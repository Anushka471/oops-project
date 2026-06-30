import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { productsAPI } from "@/api/api";
import Navbar from "@/components/Navbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function RetailerBuyingPage() {
  const { user } = useAuth();
  const [whProducts, setWhProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [qty, setQty] = useState(1);
  const [markup, setMarkup] = useState(20);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await productsAPI.getAll({ available_only: true });
      const all = res.data ?? res;

      setWhProducts(all.filter((p) => p.seller_id !== user.id));
    } catch (err) {
      toast.error("Failed to load wholesaler products");
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------------
  // ⭐ FIXED CONFIRM PURCHASE FUNCTION
  // --------------------------------------------------------
  async function confirmPurchase() {
  if (!selected) return toast.error("Select a product");

  const payload = {
    retailer_id: user.id,
    wholesaler_id: selected.seller_id,
    total_amount: selected.price * qty,
    items: [
      {
        product_id: selected.id,
        quantity: qty,
        price: selected.price,
        markup_percent: markup
      }
    ]
  };

  console.log("🛒 FINAL PAYLOAD SENT TO BACKEND:", payload);

  try {
    const resp = await fetch("http://127.0.0.1:8000/api/purchase/from-wholesaler", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const respText = await resp.text();
    let data;

    try {
      data = JSON.parse(respText);
    } catch {
      data = respText;
    }

    console.log("📦 Backend Response:", data);

    if (!resp.ok) {
      console.error("🔍 REAL BACKEND VALIDATION ERROR:", data);
      toast.error(data.detail?.[0]?.msg || "Purchase failed");
      return;
    }

    toast.success("Purchase successful!");

    setSelected(null);
    setQty(1);
    setMarkup(20);
    load();

    setTimeout(() => {
      window.location.href = "/retailer/dashboard";
    }, 800);

  } catch (err) {
    console.error("❌ ERROR:", err);
    toast.error("Failed to complete purchase");
  }
}


  async function testEndpoint() {
    try {
      const testResp = await fetch("http://127.0.0.1:8000/api/health");
      const testData = await testResp.json();
      console.log("Endpoint test result:", testData);
      toast.success("Endpoint test successful!");
    } catch (err) {
      console.error("Test failed:", err);
      toast.error("Test endpoint failed");
    }
  }

  // --------------------------------------------------------

  if (loading)
    return (
      <div className="text-center text-muted-foreground bg-background min-h-screen p-10">
        Loading products…
      </div>
    );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <div className="max-w-7xl mx-auto p-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-4xl font-extrabold text-foreground">
            Buy from Wholesaler
          </h1>
          <Button
            onClick={testEndpoint}
            variant="outline"
            className="border-primary text-primary hover:bg-muted"
          >
            Test Connection
          </Button>
        </div>

        {/* PRODUCTS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {whProducts.map((p) => (
            <Card
              key={p.id}
              className="p-4 bg-card border border-border rounded-2xl shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <CardContent>
                <img
                  src={p.image_url}
                  alt={p.name}
                  className="w-full h-44 object-cover rounded-xl mb-4 border border-border"
                />

                <h3 className="text-xl font-semibold text-foreground">
                  {p.name}
                </h3>
                <p className="text-muted-foreground text-sm mt-1">
                  {p.description}
                </p>

                {/* Rating Display */}
                {p.rating > 0 && (
                  <div className="flex items-center gap-1 mt-2">
                    <span className="text-yellow-500">★</span>
                    <span className="text-sm font-semibold text-foreground">{p.rating.toFixed(1)}</span>
                    {p.review_count && (
                      <span className="text-xs text-muted-foreground">({p.review_count})</span>
                    )}
                  </div>
                )}

                <div className="flex justify-between items-center mt-4">
                  <span className="text-primary font-bold text-lg">
                    ₹{p.price}
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-muted border border-border text-foreground">
                    Stock: {p.stock}
                  </span>
                </div>

                <div className="flex gap-2 mt-4">
                  <Button
                    className="flex-1 bg-primary hover:bg-primary/95 text-white"
                    onClick={() => setSelected(p)}
                  >
                    Select
                  </Button>
                  <Button
                    variant="outline"
                    className="border-border text-muted-foreground hover:bg-muted"
                  >
                    ℹ️
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* EMPTY STATE */}
        {whProducts.length === 0 && !loading && (
          <div className="text-center text-muted-foreground py-20">
            <p className="text-lg font-semibold">No wholesaler products available</p>
            <p className="text-sm mt-2">
              Try running /api/seed-data on your server
            </p>
          </div>
        )}

        {/* MODAL */}
        {selected && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-card border border-border p-6 rounded-2xl w-full max-w-lg shadow-2xl text-foreground">

              <h2 className="text-2xl font-bold text-foreground">
                Buying: {selected.name}
              </h2>

              <img
                src={selected.image_url}
                alt={selected.name}
                className="w-full h-48 object-cover rounded-xl mt-4 mb-4 border border-border"
              />

              <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Wholesale Price</span>
                  <div className="text-foreground font-semibold text-lg">
                    ₹{selected.price}
                  </div>
                </div>

                <div>
                  <span className="text-muted-foreground">Available</span>
                  <div className="text-foreground font-semibold text-lg">
                    {selected.stock}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-sm text-muted-foreground font-medium">Quantity</label>
                  <Input
                    type="number"
                    value={qty}
                    min={1}
                    max={selected.stock}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="bg-card text-foreground border border-input rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-sm text-muted-foreground font-medium">Markup %</label>
                  <Input
                    type="number"
                    value={markup}
                    onChange={(e) => setMarkup(Number(e.target.value))}
                    className="bg-card text-foreground border border-input rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <Button
                  variant="outline"
                  className="border-border text-foreground hover:bg-muted"
                  onClick={() => setSelected(null)}
                >
                  Cancel
                </Button>

                <Button
                  className="bg-primary hover:bg-primary/95 text-white"
                  onClick={confirmPurchase}
                >
                  Confirm Purchase
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
