require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 24) {
  console.error("Set JWT_SECRET in .env (at least 24 characters).");
  process.exit(1);
}

const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "store.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

const starterProducts = [
  {id:"p1",name:"Acoustic Pro Wireless Headphones",category:"Electronics",description:"Comfortable wireless headphones with clear sound and a modern design.",price:5990,oldPrice:8990,stock:18,rating:4.8,image:"https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900",featured:true},
  {id:"p2",name:"ActiveFit Smartwatch Series 5",category:"Electronics",description:"Everyday smartwatch with activity tracking and a bright display.",price:4500,oldPrice:6900,stock:12,rating:4.7,image:"https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900",featured:true},
  {id:"p3",name:"Urban Explorer Laptop Backpack",category:"Fashion",description:"A practical everyday backpack with a spacious laptop compartment.",price:2990,oldPrice:4990,stock:25,rating:4.6,image:"https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900",featured:true},
  {id:"p4",name:"NovaX Pro Smartphone",category:"Smartphones",description:"A sleek smartphone for everyday work, study and entertainment.",price:49900,oldPrice:59900,stock:8,rating:4.9,image:"https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900",featured:true},
  {id:"p5",name:"StrideLite Running Shoes",category:"Sports",description:"Lightweight everyday running shoes with a comfortable fit.",price:3850,oldPrice:6500,stock:20,rating:4.7,image:"https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900",featured:true},
  {id:"p6",name:"SonicBuds Pro Wireless Earbuds",category:"Electronics",description:"Compact wireless earbuds with a convenient charging case.",price:2490,oldPrice:3990,stock:30,rating:4.6,image:"https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=900",featured:true}
];

function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    const db = {users:[],products:starterProducts,orders:[]};
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    return db;
  }
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { throw new Error("data/store.json is invalid JSON. Restore a valid backup."); }
}
let db = readDB();
function saveDB() {
  const temp = DB_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DB_FILE);
}
function publicUser(user) {
  return {id:user.id,name:user.name,email:user.email,role:user.role};
}
async function ensureAdmin() {
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || "");
  if (!email || !password) {
    console.warn("Admin account not seeded: set ADMIN_EMAIL and ADMIN_PASSWORD in .env.");
    return;
  }
  let admin = db.users.find(u => u.email === email);
  if (!admin) {
    admin = {id:"u_admin",name:process.env.ADMIN_NAME || "Shop Admin",email, passwordHash:await bcrypt.hash(password,12),role:"admin",createdAt:new Date().toISOString()};
    db.users.push(admin); saveDB();
    console.log("Admin account created from .env.");
  }
}
function signToken(user) {
  return jwt.sign({sub:user.id,role:user.role},JWT_SECRET,{expiresIn:"7d"});
}
function auth(requiredRole) {
  return (req,res,next) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    try {
      const payload = jwt.verify(token,JWT_SECRET);
      const user = db.users.find(u => u.id === payload.sub);
      if (!user) return res.status(401).json({error:"Account not found."});
      if (requiredRole && user.role !== requiredRole) return res.status(403).json({error:"Admin access required."});
      req.user = user; next();
    } catch { return res.status(401).json({error:"Please log in to continue."}); }
  };
}
function cleanProduct(p) {
  return {id:p.id,name:p.name,category:p.category,description:p.description,price:p.price,oldPrice:p.oldPrice,stock:p.stock,rating:p.rating,image:p.image,featured:!!p.featured};
}

app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"1mb"}));
app.use(express.static(path.join(__dirname,"public")));
app.use("/api/auth",rateLimit({windowMs:15*60*1000,max:40,standardHeaders:true,legacyHeaders:false}));

app.get("/api/health",(req,res)=>res.json({ok:true,app:"Shoping Goods"}));
app.get("/api/products",(req,res)=>{
  const q=String(req.query.q||"").toLowerCase().trim();
  const category=String(req.query.category||"").toLowerCase().trim();
  let items=db.products.filter(p=>(!q || (p.name+" "+p.description+" "+p.category).toLowerCase().includes(q)) && (!category || p.category.toLowerCase()===category));
  res.json(items.map(cleanProduct));
});
app.get("/api/products/:id",(req,res)=>{
  const p=db.products.find(x=>x.id===req.params.id);
  if(!p) return res.status(404).json({error:"Product not found."});
  res.json(cleanProduct(p));
});

app.post("/api/auth/register",async(req,res)=>{
  const name=String(req.body.name||"").trim();
  const email=String(req.body.email||"").trim().toLowerCase();
  const password=String(req.body.password||"");
  if(name.length<2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<8)
    return res.status(400).json({error:"Enter a name, valid email and password (at least 8 characters)."});
  if(db.users.some(u=>u.email===email)) return res.status(409).json({error:"This email is already registered."});
  const user={id:"u_"+Date.now(),name,email,passwordHash:await bcrypt.hash(password,12),role:"customer",createdAt:new Date().toISOString()};
  db.users.push(user); saveDB();
  res.status(201).json({token:signToken(user),user:publicUser(user)});
});
app.post("/api/auth/login",async(req,res)=>{
  const email=String(req.body.email||"").trim().toLowerCase();
  const password=String(req.body.password||"");
  const user=db.users.find(u=>u.email===email);
  if(!user || !(await bcrypt.compare(password,user.passwordHash))) return res.status(401).json({error:"Email or password is incorrect."});
  res.json({token:signToken(user),user:publicUser(user)});
});
app.get("/api/me",auth(),(req,res)=>res.json(publicUser(req.user)));

app.post("/api/orders",auth(),(req,res)=>{
  const items=Array.isArray(req.body.items)?req.body.items:[];
  const customer=req.body.customer||{};
  const name=String(customer.name||req.user.name).trim();
  const phone=String(customer.phone||"").trim();
  const address=String(customer.address||"").trim();
  if(!name || phone.length<6 || address.length<8) return res.status(400).json({error:"Enter your name, phone number and full delivery address."});
  if(!items.length) return res.status(400).json({error:"Your cart is empty."});
  let total=0, orderItems=[];
  for(const item of items){
    const product=db.products.find(p=>p.id===String(item.productId));
    const qty=Math.floor(Number(item.quantity));
    if(!product || !Number.isInteger(qty) || qty<1 || qty>50) return res.status(400).json({error:"One or more cart items are invalid."});
    if(product.stock<qty) return res.status(409).json({error:`Not enough stock for ${product.name}.`});
    total+=product.price*qty;
    orderItems.push({productId:product.id,name:product.name,price:product.price,quantity:qty,image:product.image});
  }
  if(total>10000000) return res.status(400).json({error:"Order total is too high."});
  orderItems.forEach(item=>{db.products.find(p=>p.id===item.productId).stock-=item.quantity;});
  const order={id:"SG"+Date.now(),userId:req.user.id,customer:{name,phone,address},items:orderItems,total,paymentMethod:"Cash on Delivery",status:"Pending",createdAt:new Date().toISOString()};
  db.orders.unshift(order); saveDB();
  res.status(201).json({order});
});
app.get("/api/orders/mine",auth(),(req,res)=>res.json(db.orders.filter(o=>o.userId===req.user.id)));

app.post("/api/admin/products",auth("admin"),(req,res)=>{
  const b=req.body||{};
  const name=String(b.name||"").trim(), category=String(b.category||"").trim();
  const price=Number(b.price), stock=Math.floor(Number(b.stock));
  if(name.length<2 || !category || !Number.isFinite(price) || price<=0 || !Number.isInteger(stock) || stock<0)
    return res.status(400).json({error:"Product name, category, valid price and stock are required."});
  const product={id:"p_"+Date.now(),name,category,description:String(b.description||"").trim(),price,oldPrice:Number(b.oldPrice)||price,stock,rating:0,image:String(b.image||"").trim(),featured:!!b.featured};
  db.products.unshift(product);saveDB();res.status(201).json(cleanProduct(product));
});
app.put("/api/admin/products/:id",auth("admin"),(req,res)=>{
  const p=db.products.find(x=>x.id===req.params.id);
  if(!p) return res.status(404).json({error:"Product not found."});
  const b=req.body||{};
  if(b.name!==undefined)p.name=String(b.name).trim();
  if(b.category!==undefined)p.category=String(b.category).trim();
  if(b.description!==undefined)p.description=String(b.description).trim();
  if(b.price!==undefined){const n=Number(b.price);if(!Number.isFinite(n)||n<=0)return res.status(400).json({error:"Invalid price."});p.price=n;}
  if(b.oldPrice!==undefined)p.oldPrice=Number(b.oldPrice)||p.price;
  if(b.stock!==undefined){const n=Number(b.stock);if(!Number.isInteger(n)||n<0)return res.status(400).json({error:"Invalid stock."});p.stock=n;}
  if(b.image!==undefined)p.image=String(b.image).trim();
  if(b.featured!==undefined)p.featured=!!b.featured;
  saveDB();res.json(cleanProduct(p));
});
app.delete("/api/admin/products/:id",auth("admin"),(req,res)=>{
  const before=db.products.length;db.products=db.products.filter(p=>p.id!==req.params.id);
  if(db.products.length===before)return res.status(404).json({error:"Product not found."});
  saveDB();res.json({ok:true});
});
app.get("/api/admin/orders",auth("admin"),(req,res)=>res.json(db.orders));
app.patch("/api/admin/orders/:id",auth("admin"),(req,res)=>{
  const order=db.orders.find(o=>o.id===req.params.id);
  if(!order)return res.status(404).json({error:"Order not found."});
  const allowed=["Pending","Confirmed","Processing","Shipped","Delivered","Cancelled"];
  const status=String(req.body.status||"");
  if(!allowed.includes(status))return res.status(400).json({error:"Invalid order status."});
  if(order.status==="Cancelled" || order.status==="Delivered")return res.status(409).json({error:"This order is already closed."});
  order.status=status;order.updatedAt=new Date().toISOString();saveDB();res.json(order);
});

app.get("/admin",(req,res)=>res.sendFile(path.join(__dirname,"public","admin.html")));
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));

ensureAdmin().then(()=>app.listen(PORT,()=>console.log(`Shoping Goods running at http://localhost:${PORT}`)));
