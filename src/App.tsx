import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import RestaurantPage from "./pages/Restaurant.tsx";
import Cart from "./pages/Cart.tsx";
import OrderTracking from "./pages/OrderTracking.tsx";
import OrderChatPage from "./pages/OrderChatPage.tsx";
import Auth from "./pages/Auth.tsx";
import Painel from "./pages/Painel.tsx";
import StoreEditor from "./pages/StoreEditor.tsx";
import OrderManager from "./pages/OrderManager.tsx";
import Reports from "./pages/Reports.tsx";
import MyOrders from "./pages/MyOrders.tsx";
import CustomerAuth from "./pages/CustomerAuth.tsx";
import DriverAuth from "./pages/DriverAuth.tsx";
import DriverDashboard from "./pages/DriverDashboard.tsx";
import DriverChatPage from "./pages/DriverChatPage.tsx";
import { CartProvider } from "./context/CartContext";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <CartProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/loja/:slug" element={<RestaurantPage />} />
            <Route path="/loja/:slug/cart" element={<Cart />} />
            <Route path="/loja/:slug/order/:id" element={<OrderTracking />} />
            <Route path="/loja/:slug/order/:id/chat" element={<OrderChatPage />} />
            <Route path="/meus-pedidos" element={<MyOrders />} />
            <Route path="/entrar" element={<CustomerAuth />} />
            <Route path="/entregador/login" element={<DriverAuth />} />
            <Route path="/entregador" element={<DriverDashboard />} />
            <Route path="/entregador/pedido/:id/chat" element={<DriverChatPage />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/painel" element={<Painel />} />
            <Route path="/painel/loja/:id" element={<StoreEditor />} />
            <Route path="/painel/loja/:id/pedidos" element={<OrderManager />} />
            <Route path="/painel/loja/:id/relatorios" element={<Reports />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </CartProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
