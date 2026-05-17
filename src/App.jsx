import { Routes, Route } from "react-router-dom";

import Home from "./components/Home";
import TokenPanel from "./components/TokenPanel";
import Login from "./components/login"; 
import AdminLogin from "./components/AdminLogin";
import Register from "./components/Register";
import Services from "./components/Services";
import About from "./components/About";
import Contact from "./components/Contact";
import QueueStatus from "./components/QueueStatus";
import AdminDashboard from "./components/Admindashboard";
import StaffDashboard from "./components/Staffdashboard";
import StaffLogin from "./components/Stafflogin";
import StaffRegister from "./components/staffregister";
import AdminRegister from "./components/Adminregister";


const ADMIN_DASHBOARD_PATHS = [
  "/admindashboard",
  "/adminqueue",
  "/adminstaff",
  "/adminactivity",
  "/admincontrols",
];

export default function App() {
  return (
    
      <Routes>
        {/* Main Routes */}
        
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Feature Pages */}
        <Route path="/token" element={<TokenPanel />} />
        <Route path="/services" element={<Services />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/queuestatus" element={<QueueStatus />} />

        {/* Admin / Staff */}
        <Route path="/adminlogin" element={<AdminLogin />} />
        {ADMIN_DASHBOARD_PATHS.map((path) => (
          <Route key={path} path={path} element={<AdminDashboard />} />
        ))}
         <Route path="/stafflogin" element={<StaffLogin />} />
        <Route path="/staffdashboard" element={<StaffDashboard />} />
        <Route path="/StaffRegister" element={<StaffRegister />} />
        <Route path="/AdminRegister" element={<AdminRegister/>} />
        

      </Routes>
  
  );
}
