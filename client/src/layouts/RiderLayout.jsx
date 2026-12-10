import { Link, Outlet, useNavigate } from "react-router-dom";
import { Bike, History, ListChecks } from "lucide-react";
import { BottomNav, Button, Logo, NavLinks, TopBar } from "../components/ui";
import OnlineToggle from "../components/OnlineToggle";
import { useAuth } from "../context/AuthContext";

export default function RiderLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const links = [
    { to: "/rider/available", label: "Available", icon: ListChecks },
    { to: "/rider/active", label: "Active", icon: Bike },
    { to: "/rider/history", label: "History", icon: History },
  ];
  const signOut = () => { logout(); navigate("/login", { replace: true }); };
  return (
    <div className="min-h-screen bg-cream">
      <TopBar
        left={<Link to="/rider/available"><Logo portal="Rider" light /></Link>}
        right={<><OnlineToggle /><Button size="sm" variant="accent" onClick={signOut}>Log out</Button></>}
      ><NavLinks items={links} className="hidden sm:flex" /></TopBar>
      <main className="mx-auto max-w-2xl pb-24 sm:pb-8"><Outlet /></main>
      <BottomNav items={links} />
    </div>
  );
}
