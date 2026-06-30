// CustomerDashboard.js
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { categoriesAPI, productsAPI, cartAPI, healthAPI } from "@/api/api";
import { toast } from "sonner";

import { Search, ShoppingCart, Minus, Plus, Package } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";

// Client-side cart fallback
const clientSideCart = {
  addItem: (product, quantity) => {
    const cart = JSON.parse(localStorage.getItem('customer_cart') || '{}');
    if (!cart.items) cart.items = [];
    
    const existingIndex = cart.items.findIndex(item => item.product_id === product.id);
    if (existingIndex >= 0) {
      cart.items[existingIndex].quantity += quantity;
    } else {
      cart.items.push({
        product_id: product.id,
        product_name: product.name,
        price: product.price,
        quantity: quantity,
        image_url: product.image_url
      });
    }
    
    localStorage.setItem('customer_cart', JSON.stringify(cart));
    return cart;
  },
  
  getCart: () => {
    return JSON.parse(localStorage.getItem('customer_cart') || '{"items": []}');
  }
};

const CustomerDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // ❗ CUSTOMER ID (not retailer)
  const CUSTOMER_ID = user?.id;

  // ❗ Retailer from which customer buys — Use preferred_retailer_id from user profile or fallback
  const RETAILER_ID = user?.preferred_retailer_id || "9b155690-f6b4-4119-b3d0-4f4e8d717e18";

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [priceRange, setPriceRange] = useState("all");

  const [quantities, setQuantities] = useState({});
  const [showQtyBox, setShowQtyBox] = useState({});
  const [inputFocused, setInputFocused] = useState({}); // Track focused inputs

  // ----------------------------------------
  // Debug user data on load
  // ----------------------------------------
  useEffect(() => {
    console.log("👤 Current user:", user);
    console.log("🆔 Customer ID:", CUSTOMER_ID);
    console.log("🏪 Retailer ID:", RETAILER_ID);
    
    // Test backend connection
    testBackendConnection();
  }, [user]);

  // ----------------------------------------
  // Test backend connection
  // ----------------------------------------
  const testBackendConnection = async () => {
    try {
      console.log("🔗 Testing backend connection...");
      const healthResponse = await healthAPI.check();
      console.log("✅ Backend health:", healthResponse.data);
      
      if (CUSTOMER_ID) {
        const cartTest = await healthAPI.testCart(CUSTOMER_ID);
        console.log("🛒 Cart test result:", cartTest.data);
      }
    } catch (error) {
      console.error("❌ Backend connection failed:", error);
      toast.error("Backend server is not responding");
    }
  };

  // ----------------------------------------
  // Load initial data
  // ----------------------------------------
  useEffect(() => {
    fetchCategories();
    fetchProducts();
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [selectedCategory, priceRange]);

  // ----------------------------------------
  // Fetch categories
  // ----------------------------------------
  const fetchCategories = async () => {
    try {
      const res = await categoriesAPI.getAll();
      setCategories(res.data);
    } catch {
      toast.error("Failed to load categories");
    }
  };

  // ----------------------------------------
  // Fetch products from retailer
  // ----------------------------------------
  const fetchProducts = async () => {
    setLoading(true);

    try {
      console.log("🔍 Fetching products for retailer:", RETAILER_ID);
      const res = await productsAPI.getByRetailer(RETAILER_ID);
      let filtered = res.data;

      console.log("📦 Products from assigned retailer:", filtered.length);

      // If products found from assigned retailer, show those at top, then others
      if (filtered.length > 0) {
        console.log("✅ Found products from assigned retailer, fetching others too");
        const allRes = await productsAPI.getAll();
        const otherProducts = allRes.data.filter(
          p => p.seller_id !== RETAILER_ID
        );
        // Assigned retailer products first, then others
        filtered = [...filtered, ...otherProducts];
      } else {
        // No products from assigned retailer, show all
        console.log("⚠️ No products from assigned retailer, showing all products");
        const allRes = await productsAPI.getAll();
        filtered = allRes.data;
        toast.info("Showing products from all retailers");
      }

      // Filter by category
      if (selectedCategory !== "all") {
        filtered = filtered.filter(p => p.category_id === selectedCategory);
      }

      // Search filter
      if (searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase();
        filtered = filtered.filter(
          p =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        );
      }

      // Price filtering
      filtered = filtered.filter(p => {
        const price = p.price;
        switch (priceRange) {
          case "under100":
            return price <= 100;
          case "100to500":
            return price >= 100 && price <= 500;
          case "500to1000":
            return price >= 500 && price <= 1000;
          case "1000to5000":
            return price >= 1000 && price <= 5000;
          case "above5000":
            return price >= 5000;
          default:
            return true;
        }
      });

      // Quantity box defaults
      const qty = {};
      const show = {};
      const focused = {};
      filtered.forEach(p => {
        qty[p.id] = 1;
        show[p.id] = false;
        focused[p.id] = false;
      });

      setProducts(filtered);
      setQuantities(qty);
      setShowQtyBox(show);
      setInputFocused(focused);
    } catch (e) {
      console.error("❌ Fetch products error:", e);
      toast.error("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------
  // Update quantity (bounded properly)
  // ----------------------------------------
  const updateQuantity = (product, value) => {
    let num = Number(value);
    if (isNaN(num) || num < 1) num = 1;
    if (num > product.stock) num = product.stock;

    setQuantities(prev => ({ ...prev, [product.id]: num }));
  };

  // ----------------------------------------
  // Handle input focus - clear initial value
  // ----------------------------------------
  const handleInputFocus = (productId) => {
    setInputFocused(prev => ({ ...prev, [productId]: true }));
    
    // Clear the initial "1" when user focuses on input for the first time
    if (quantities[productId] === 1) {
      setQuantities(prev => ({ ...prev, [productId]: "" }));
    }
  };

  // ----------------------------------------
  // Handle input blur - ensure valid value
  // ----------------------------------------
  const handleInputBlur = (productId, product) => {
    setInputFocused(prev => ({ ...prev, [productId]: false }));
    
    // If input is empty or invalid, set to minimum 1
    if (!quantities[productId] || quantities[productId] === "" || quantities[productId] < 1) {
      setQuantities(prev => ({ ...prev, [productId]: 1 }));
    }
  };

  // ----------------------------------------
  // Handle input change with better UX
  // ----------------------------------------
  const handleInputChange = (product, value) => {
    // Allow empty string for better UX while typing
    if (value === "") {
      setQuantities(prev => ({ ...prev, [product.id]: "" }));
      return;
    }

    let num = Number(value);
    if (isNaN(num)) {
      // If not a number, keep the string for display but don't update the actual quantity
      return;
    }

    // Apply bounds
    if (num < 1) num = 1;
    if (num > product.stock) num = product.stock;

    setQuantities(prev => ({ ...prev, [product.id]: num }));
  };

  // ----------------------------------------
  // Add to cart - DEBUGGING VERSION
  // ----------------------------------------
  const addToCart = async (product) => {
    if (!CUSTOMER_ID) {
      toast.error("Please log in as a customer first!");
      return;
    }

    // Validate IDs
    console.log("🛒 Add to Cart Debug:", {
      customerId: CUSTOMER_ID,
      productId: product.id,
      quantity: quantities[product.id],
      product: product.name
    });

    let qty = quantities[product.id] || 1;
    
    // Ensure quantity is valid number
    if (isNaN(qty) || qty < 1) {
      qty = 1;
      setQuantities(prev => ({ ...prev, [product.id]: 1 }));
    }
    
    if (qty > product.stock) qty = product.stock;

    try {
      const payload = {
        product_id: product.id,
        quantity: qty
      };

      console.log("📦 Sending payload:", payload);
      console.log("🔗 URL will be:", `http://127.0.0.1:8000/api/cart/${CUSTOMER_ID}`);

      const response = await cartAPI.addItem(CUSTOMER_ID, payload);
      
      console.log("✅ Cart API Response:", response.data);
      toast.success("Added to cart!");
      setShowQtyBox(prev => ({ ...prev, [product.id]: true }));

    } catch (err) {
      console.error("❌ Cart Error Details:", {
        message: err.message,
        code: err.code,
        status: err.response?.status,
        data: err.response?.data,
        url: err.config?.url
      });

      // Specific error handling
      if (err.code === 'ERR_NETWORK') {
        toast.error("Cannot connect to server. Check if backend is running.");
        
        // Fallback to localStorage
        console.log("🔄 Using localStorage fallback...");
        clientSideCart.addItem(product, qty);
        toast.success("Added to cart (offline mode)");
        setShowQtyBox(prev => ({ ...prev, [product.id]: true }));
        
      } else if (err.response?.status === 500) {
        toast.error("Server error. Check backend logs.");
      } else if (err.response?.status === 404) {
        toast.error("Cart service unavailable.");
      } else if (err.response?.status === 400) {
        toast.error(`Invalid request: ${err.response?.data?.detail || 'Check user ID'}`);
      } else {
        toast.error(`Failed to add to cart: ${err.response?.data?.detail || err.message}`);
      }
    }
  };

  // ----------------------------------------
  // UI
  // ----------------------------------------
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Classy organic header banner */}
      <div className="w-full bg-primary/5 border-b border-border/50 py-2.5 text-center text-xs font-semibold text-primary">
        🌾 Fresh local groceries delivered straight to your door from your matched retailer.
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        
        {/* HEADER SECTION */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-foreground tracking-tight">
              Welcome, {user?.name}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">Explore available stock from your matched retailer shop</p>
          </div>
          <div className="self-start sm:self-center text-xs bg-primary/10 border border-primary/20 text-primary px-3 py-1.5 rounded-full font-bold">
            Matched Store: {RETAILER_ID === "ret1" ? "Retailer One" : "Default Retailer"}
          </div>
        </div>

        {/* Category Filter */}
        <div className="mb-6">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
            Shop by Category
          </h2>

          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
            <Badge
              variant={selectedCategory === "all" ? "default" : "outline"}
              onClick={() => setSelectedCategory("all")}
              className="cursor-pointer px-3 py-1 text-xs rounded-lg transition-all"
            >
              All Products
            </Badge>

            {categories.map(c => (
              <Badge
                key={c.id}
                variant={selectedCategory === c.id ? "default" : "outline"}
                onClick={() => setSelectedCategory(c.id)}
                className="cursor-pointer px-3 py-1 text-xs rounded-lg transition-all"
              >
                {c.name}
              </Badge>
            ))}
          </div>
        </div>

        {/* Search + Price Filter */}
        <div className="mb-6 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <form
            onSubmit={e => {
              e.preventDefault();
              fetchProducts();
            }}
            className="sm:col-span-3"
          >
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="bg-card border-input text-foreground h-9 pl-9 text-sm rounded-lg focus-visible:ring-primary"
                />
              </div>
              <Button size="sm" type="submit" className="bg-primary text-white hover:bg-primary/95 h-9 rounded-lg px-4">
                Search
              </Button>
            </div>
          </form>

          <Select value={priceRange} onValueChange={setPriceRange}>
            <SelectTrigger className="border-border bg-card text-foreground h-9 text-sm rounded-lg">
              <SelectValue placeholder="Price Range" />
            </SelectTrigger>
            <SelectContent className="bg-card text-foreground border border-border rounded-xl">
              <SelectItem value="all">All Prices</SelectItem>
              <SelectItem value="under100">Under ₹100</SelectItem>
              <SelectItem value="100to500">₹100 - ₹500</SelectItem>
              <SelectItem value="500to1000">₹500 - ₹1000</SelectItem>
              <SelectItem value="1000to5000">₹1000 - ₹5000</SelectItem>
              <SelectItem value="above5000">Above ₹5000</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* PRODUCT GRID */}
        {loading ? (
          <div className="text-center py-20 text-muted-foreground flex flex-col items-center gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <p className="text-sm">Loading fresh stock...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-border rounded-2xl bg-muted/30">
            <Package className="h-12 w-12 mx-auto text-muted-foreground/45 mb-3" />
            <p className="font-semibold text-foreground text-sm">No products found</p>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your filters or search keywords.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map(product => (
              <Card key={product.id} className="hover:shadow-md transition-all bg-card border-border overflow-hidden rounded-xl flex flex-col justify-between">
                <div onClick={() => navigate(`/product/${product.id}`)} className="cursor-pointer">
                  <div className="aspect-[4/3] bg-muted overflow-hidden border-b border-border">
                    <img
                      src={product.image_url || "https://placehold.co/400x300?text=Product"}
                      alt={product.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  <CardContent className="p-3.5 pb-2 space-y-1.5">
                    <h3 className="font-bold text-foreground text-sm tracking-tight leading-snug line-clamp-1">
                      {product.name}
                    </h3>
                    <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                      {product.description}
                    </p>

                    {/* Rating Display */}
                    {product.rating > 0 && (
                      <div className="flex items-center gap-1">
                        <span className="text-amber-500 text-xs">★</span>
                        <span className="text-xs font-bold text-foreground">{product.rating.toFixed(1)}</span>
                        {product.review_count && (
                          <span className="text-[10px] text-muted-foreground">({product.review_count})</span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-sm font-extrabold text-primary">
                        ₹{product.price}
                      </span>
                      {product.stock > 0 ? (
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                          In Stock: {product.stock}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                          Out of Stock
                        </span>
                      )}
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="p-3.5 pt-0 flex flex-col gap-2">
                  {/* Quantity box */}
                  {showQtyBox[product.id] && (
                    <div className="flex gap-2 items-center bg-muted p-1.5 rounded-xl border border-border w-full justify-between">
                      <Button
                        size="icon"
                        variant="outline"
                        disabled={quantities[product.id] <= 1}
                        onClick={() =>
                          updateQuantity(product, quantities[product.id] - 1)
                        }
                        className="bg-card text-foreground border-border h-7 w-7 rounded-lg"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>

                      <Input
                        type="number"
                        min={1}
                        max={product.stock}
                        value={quantities[product.id]}
                        onChange={e =>
                          handleInputChange(product, e.target.value)
                        }
                        onFocus={() => handleInputFocus(product.id)}
                        onBlur={() => handleInputBlur(product.id, product)}
                        className="w-12 text-center bg-card border-none h-7 text-xs font-semibold p-0 focus-visible:ring-0"
                        placeholder="1"
                      />

                      <Button
                        size="icon"
                        variant="outline"
                        disabled={quantities[product.id] >= product.stock}
                        onClick={() =>
                          updateQuantity(product, quantities[product.id] + 1)
                        }
                        className="bg-card text-foreground border-border h-7 w-7 rounded-lg"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  )}

                  {/* ADD TO CART BUTTON */}
                  <Button
                    className="w-full bg-primary text-white hover:bg-primary/95 shadow-sm rounded-lg h-9 text-xs font-bold"
                    disabled={product.stock === 0}
                    onClick={() => addToCart(product)}
                  >
                    <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
                    {showQtyBox[product.id]
                      ? `Update Qty (${quantities[product.id] || 1})`
                      : "Add to Cart"}
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerDashboard;