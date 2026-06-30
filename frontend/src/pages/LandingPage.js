import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { categoriesAPI } from '@/api/api';

import { Store, ArrowRight, ShoppingBag, Package, Users } from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      if (user.role === "customer") navigate("/customer/dashboard");
      if (user.role === "retailer") navigate("/retailer/dashboard");
      if (user.role === "wholesaler") navigate("/wholesaler/dashboard");
    }
  }, [user]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* NAVBAR */}
      <nav className="backdrop-blur-md bg-background/80 sticky top-0 border-b border-border z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Store className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold bg-gradient-to-r from-primary to-emerald-800 bg-clip-text text-transparent">
              Live MART
            </span>
          </div>

          <div className="flex gap-4">
            <Button
              variant="ghost"
              className="text-foreground hover:bg-muted"
              onClick={() => navigate("/auth")}
            >
              Login
            </Button>

            <Button
              className="bg-primary hover:bg-primary/95 text-white shadow-lg shadow-primary/20"
              onClick={() => navigate("/auth")}
            >
              Get Started
            </Button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="py-28 px-6">
        <div className="max-w-6xl mx-auto text-center">
          <h1 className="text-5xl md:text-7xl font-extrabold leading-tight bg-gradient-to-r from-primary to-emerald-800 bg-clip-text text-transparent">
            The Future of Online Delivery
          </h1>

          <p className="text-muted-foreground mt-6 max-w-2xl mx-auto text-lg">
            Customers &bull; Retailers &bull; Wholesalers — all connected in a seamless, classy, and organic marketplace.
          </p>

          <div className="mt-10 flex justify-center gap-4">
            <Button
              size="lg"
              className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20"
              onClick={() => navigate('/auth')}
            >
              Shop Now
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-primary text-primary hover:bg-primary hover:text-white"
              onClick={() => navigate('/auth')}
            >
              Become a Seller
            </Button>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-20 bg-gradient-to-b from-background to-secondary/30 px-6 border-t border-border/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-16 text-foreground">
            Why Choose Us?
          </h2>

          <div className="grid md:grid-cols-3 gap-10">
            {[{
              icon: <ShoppingBag className="h-12 w-12 text-primary" />,
              title: "Customers",
              desc: "Shop thousands of products with lightning-fast delivery.",
            },
            {
              icon: <Package className="h-12 w-12 text-emerald-700" />,
              title: "Retailers",
              desc: "Manage inventory, orders, and supply with ease.",
            },
            {
              icon: <Users className="h-12 w-12 text-amber-800" />,
              title: "Wholesalers",
              desc: "Sell in bulk and expand your distribution rapidly.",
            }].map((f, i) => (
              <Card
                key={i}
                className="bg-card border-border hover:border-primary transition-all hover:shadow-xl shadow-sm"
              >
                <CardContent className="text-center py-10">
                  <div className="flex justify-center mb-4">{f.icon}</div>
                  <h3 className="text-xl font-semibold text-foreground">{f.title}</h3>
                  <p className="text-muted-foreground mt-2">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-card py-8 text-center border-t border-border">
        <p className="text-muted-foreground">&copy; 2025 Live MART</p>
      </footer>
    </div>
  );
};

export default LandingPage;
