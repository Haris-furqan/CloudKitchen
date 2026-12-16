import { Link, Outlet, useNavigate } from "react-router-dom";
import { ClipboardList, Menu as MenuIcon, ShoppingCart } from "lucide-react";
import { BottomNav, Button, Logo, NavLinks, TopBar } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function CustomerLayout() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const links = [
    { to: "/menu", label: "Menu", icon: MenuIcon },
    { to: "/cart", label: "Cart", icon: ShoppingCart, badge: count },
    { to: "/orders", label: "My orders", icon: ClipboardList },
  ];
  const signOut = () => { logout(); navigate("/login", { replace: true }); };

  return (
    <div className="min-h-screen bg-cream">
      <TopBar
        left={<Link to="/menu"><Logo portal="Order food" light /></Link>}
        right={<><span className="hidden max-w-48 truncate text-sm text-white/80 sm:block">{user?.name || user?.phone}</span><Button size="sm" variant="accent" onClick={signOut}>Log out</Button></>}
      >
        <NavLinks items={links} className="hidden sm:flex" />
      </TopBar>
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:pb-8"><Outlet /></main>
      <BottomNav items={links} />
    </div>
  );
}
