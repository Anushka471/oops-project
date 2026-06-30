// CheckoutPage.js
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { cartAPI, productsAPI, ordersAPI, healthAPI } from "@/api/api";
import { toast } from "sonner";
import { Wallet, ShoppingCart, CreditCard } from "lucide-react";

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { user, loadRetailerStats } = useAuth();

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || "");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [backendStatus, setBackendStatus] = useState("checking");

  useEffect(() => {
    checkBackendHealth();
    fetchCart();
  }, []);

  const formatPrice = (n) => Number(n).toLocaleString("en-IN");

  // Check backend health
  const checkBackendHealth = async () => {
    try {
      await healthAPI.check();
      setBackendStatus("healthy");
    } catch (error) {
      console.error("Backend health check failed:", error);
      setBackendStatus("unhealthy");
      toast.error("Backend server is not responding");
    }
  };

  const fetchCart = async () => {
    try {
      if (!user?.id) {
        toast.error("Please log in first");
        navigate("/login");
        return;
      }

      console.log("🛒 Fetching cart for user:", user.id);
      const response = await cartAPI.getCart(user.id);

      const rawItems = Array.isArray(response.data)
        ? response.data
        : response.data?.items || [];

      console.log("📦 Raw cart items:", rawItems);

      if (rawItems.length === 0) {
        toast.error("Your cart is empty");
        navigate("/cart");
        return;
      }

      const enriched = await Promise.all(
        rawItems.map(async (item) => {
          try {
            const p = await productsAPI.getById(item.product_id);
            return { 
              ...item, 
              product: p.data,
              quantity: Number(item.quantity) || 1
            };
          } catch {
            return {
              ...item,
              product: {
                id: item.product_id,
                name: "Unknown Product",
                price: 0,
                image_url: "",
                unit: "",
                seller_id: "unknown"
              },
              quantity: Number(item.quantity) || 1
            };
          }
        })
      );

      setCartItems(enriched);
    } catch (err) {
      console.error("❌ Cart load error:", err);
      if (err.response?.status === 404) {
        // Cart doesn't exist yet, that's fine
        setCartItems([]);
        toast.error("Your cart is empty");
        navigate("/cart");
      } else {
        toast.error("Failed to load cart");
      }
    }
  };

  const calculateTotal = () =>
    cartItems.reduce(
      (sum, item) => sum + Number(item.product?.price || 0) * Number(item.quantity || 1),
      0
    );

  // ------------------------------------------------
  //   RAZORPAY PAYMENT HANDLER
  // ------------------------------------------------
  const handlePlaceOrder = async (e) => {
    e.preventDefault();

    if (!deliveryAddress.trim()) {
      toast.error("Please enter delivery address");
      return;
    }

    if (cartItems.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    setLoading(true);

    try {
      const items = cartItems.map((it) => ({
        product_id: it.product.id,
        quantity: it.quantity,
      }));

      // If card payment, redirect to payment page
      if (paymentMethod === "card") {
        const total = calculateTotal();
        navigate("/payment", {
          state: {
            items,
            deliveryAddress,
            total,
            cartItems
          }
        });
        setLoading(false);
        return;
      }

      // COD order
      const payload = {
        items,
        delivery_address: deliveryAddress,
        payment_method: "cod",
      };

      console.log("🎯 Placing COD order with payload:", payload);
      const response = await ordersAPI.create(user.id, payload);
      console.log("✅ Order created:", response.data);

      // Update seller stats
      const sellerIds = [
        ...new Set(cartItems.map((it) => it.product.seller_id).filter(id => id && id !== "unknown")),
      ];
      sellerIds.forEach((sid) => {
        if (loadRetailerStats) {
          loadRetailerStats(sid);
        }
      });

      toast.success("Order placed successfully!");
      navigate(`/order/${response.data.id}`);
    } catch (error) {
      console.error("❌ Order error:", {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });

      let errorMessage = "Failed to place order";
      
      if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      } else if (error.code === 'ERR_NETWORK') {
        errorMessage = "Cannot connect to server. Please check your connection.";
      } else if (error.response?.status === 500) {
        errorMessage = "Server error. Please try again later.";
      }

      toast.error(errorMessage);
      setLoading(false);
    }
  };

  if (backendStatus === "unhealthy") {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-8 text-center">
          <div className="bg-destructive/10 border border-destructive/20 text-destructive px-6 py-8 rounded-2xl max-w-md mx-auto mb-6 shadow-sm">
            <strong className="text-foreground text-lg block mb-2">Backend Server Unavailable</strong>
            <p className="text-muted-foreground text-sm">Please make sure your backend server is running on http://127.0.0.1:8000</p>
          </div>
          <Button onClick={checkBackendHealth} className="bg-primary hover:bg-primary/95 text-white rounded-xl shadow-md">Retry Connection</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8 text-foreground">Checkout</h1>

        {cartItems.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingCart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">Your cart is empty</p>
            <Button onClick={() => navigate("/cart")} className="bg-primary hover:bg-primary/95 text-white rounded-xl shadow-md">Return to Cart</Button>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder}>
            <div className="grid lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-6">
                <Card className="bg-card border border-border shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-xl font-bold text-foreground">Delivery Address</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Label htmlFor="address" className="text-muted-foreground font-medium mb-1.5 block">Address</Label>
                    <Input
                      id="address"
                      placeholder="Enter delivery address"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      className="bg-card text-foreground border border-input rounded-xl"
                      required
                    />
                  </CardContent>
                </Card>

                <Card className="bg-card border border-border shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-xl font-bold text-foreground">Payment Method</CardTitle>
                  </CardHeader>

                  <CardContent>
                    <RadioGroup
                      value={paymentMethod}
                      onValueChange={setPaymentMethod}
                    >
                      <div className="flex items-center gap-2 mb-4">
                        <RadioGroupItem value="card" id="card" className="border-primary text-primary" />
                        <Label htmlFor="card" className="cursor-pointer flex items-center text-foreground font-medium">
                          <CreditCard className="mr-2 h-4 w-4 text-primary" />
                          Online Payment (Razorpay / Card)
                        </Label>
                      </div>

                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="cod" id="cod" className="border-primary text-primary" />
                        <Label htmlFor="cod" className="cursor-pointer flex items-center text-foreground font-medium">
                          <Wallet className="mr-2 h-4 w-4 text-primary" />
                          Cash on Delivery
                        </Label>
                      </div>
                    </RadioGroup>
                  </CardContent>
                </Card>
              </div>

              <div className="lg:col-span-1">
                <Card className="sticky top-20 bg-card border border-border shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-xl font-bold text-foreground">Order Summary</CardTitle>
                  </CardHeader>

                  <CardContent>
                    <div className="space-y-3 mb-4 max-h-64 overflow-y-auto pr-1">
                      {cartItems.map((item) => (
                        <div
                          key={item.product.id}
                          className="flex justify-between text-sm border-b border-border pb-2"
                        >
                          <div className="flex-1">
                            <div className="font-medium text-foreground">{item.product.name}</div>
                            <div className="text-muted-foreground text-xs">
                              Qty: {item.quantity} × ₹{formatPrice(item.product.price)}
                            </div>
                          </div>
                          <span className="font-semibold text-foreground">
                            ₹{formatPrice(item.product.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-border pt-3 space-y-2">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal</span>
                        <span className="text-foreground font-medium">₹{formatPrice(calculateTotal())}</span>
                      </div>

                      <div className="flex justify-between text-muted-foreground">
                        <span>Delivery</span>
                        <span className="text-emerald-700 font-medium">FREE</span>
                      </div>

                      <div className="border-t border-border pt-3 flex justify-between text-lg font-bold text-foreground">
                        <span>Total</span>
                        <span className="text-primary font-extrabold">₹{formatPrice(calculateTotal())}</span>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={loading || backendStatus !== "healthy"}
                      className="w-full mt-6 bg-primary hover:bg-primary/95 text-white rounded-xl shadow-md py-3"
                    >
                      {loading ? "Processing..." : paymentMethod === "card" ? "Proceed to Payment" : "Place Order"}
                    </Button>

                    {backendStatus !== "healthy" && (
                      <p className="text-sm text-destructive mt-2 text-center font-medium">
                        Backend server is unavailable
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default CheckoutPage;