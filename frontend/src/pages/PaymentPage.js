// PaymentPage.js
import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { ordersAPI } from "@/api/api";
import { toast } from "sonner";
import { CreditCard, Lock, ArrowLeft, Smartphone, Check, ShieldCheck, Loader2 } from "lucide-react";

const PaymentPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loadRetailerStats } = useAuth();

  // Get order data passed from checkout
  const { items, deliveryAddress, total, cartItems } = location.state || {};

  const [paymentMode, setPaymentMode] = useState("razorpay"); // 'razorpay' or 'card'
  const [loading, setLoading] = useState(false);

  // Direct Card States
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [cvv, setCvv] = useState("");

  // Simulated Razorpay Overlay States
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [razorpayStep, setRazorpayStep] = useState("options"); // 'options', 'upi', 'card', 'netbanking', 'otp', 'success'
  const [razorpayPhone, setRazorpayPhone] = useState(user?.phone || "9876543210");
  const [razorpayEmail, setRazorpayEmail] = useState(user?.email || "customer@example.com");
  const [razorpayUpiId, setRazorpayUpiId] = useState("");
  const [razorpayOtp, setRazorpayOtp] = useState("");

  const formatPrice = (n) => Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2 });

  // Expiry date MM/YY formatting
  const formatExpiryDate = (value) => {
    const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
    if (v.length >= 2) {
      return v.slice(0, 2) + "/" + v.slice(2, 4);
    }
    return v;
  };

  const handleCardNumberChange = (e) => {
    const v = e.target.value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
    const parts = [];
    for (let i = 0; i < v.length; i += 4) {
      parts.push(v.substring(i, i + 4));
    }
    if (v.length <= 16) {
      setCardNumber(parts.join(" "));
    }
  };

  const handleExpiryChange = (e) => {
    const formatted = formatExpiryDate(e.target.value);
    if (formatted.replace(/\//g, "").length <= 4) {
      setExpiryDate(formatted);
    }
  };

  const handleCvvChange = (e) => {
    const value = e.target.value.replace(/[^0-9]/gi, "");
    if (value.length <= 3) {
      setCvv(value);
    }
  };

  // Direct Card Order Submission
  const handleDirectCardPayment = async (e) => {
    e.preventDefault();

    if (!cardNumber || cardNumber.replace(/\s/g, "").length < 16) {
      toast.error("Please enter a valid 16-digit card number");
      return;
    }
    if (!cardName.trim()) {
      toast.error("Please enter cardholder name");
      return;
    }
    if (!expiryDate || expiryDate.length < 5) {
      toast.error("Please enter expiry date (MM/YY)");
      return;
    }
    if (!cvv || cvv.length < 3) {
      toast.error("Please enter CVV");
      return;
    }

    setLoading(true);

    try {
      // Simulate payment processing
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const payload = {
        items,
        delivery_address: deliveryAddress,
        payment_method: "card",
        card_last4: cardNumber.slice(-4),
      };

      console.log("🎯 Placing card order:", payload);
      const response = await ordersAPI.create(user.id, payload);
      console.log("✅ Order created:", response.data);

      if (cartItems) {
        const sellerIds = [
          ...new Set(cartItems.map((it) => it.product?.seller_id).filter(id => id && id !== "unknown")),
        ];
        sellerIds.forEach((sid) => {
          if (loadRetailerStats) loadRetailerStats(sid);
        });
      }

      toast.success("Payment successful! Order placed.");
      navigate(`/order/${response.data.id}`);
    } catch (error) {
      console.error("❌ Card payment error:", error);
      toast.error(error.response?.data?.detail || "Payment failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Razorpay Simulation Logic
  const handleOpenRazorpay = () => {
    if (!razorpayPhone.trim() || !razorpayEmail.trim()) {
      toast.error("Please fill in contact phone and email first");
      return;
    }
    setRazorpayStep("options");
    setShowRazorpay(true);
  };

  const handleRazorpayOptionSelect = (option) => {
    setRazorpayStep(option);
  };

  const handleRazorpayPay = () => {
    // Basic validations
    if (razorpayStep === "upi" && !razorpayUpiId.includes("@")) {
      toast.error("Please enter a valid UPI ID (e.g. user@upi)");
      return;
    }
    setRazorpayStep("otp");
  };

  const handleRazorpayOtpSubmit = async () => {
    if (razorpayOtp.length < 4) {
      toast.error("Please enter a valid verification code");
      return;
    }
    setRazorpayStep("loading_bank");
    
    // Simulate transaction clearing
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setRazorpayStep("success");

    // Hold success tick screen, then submit order
    setTimeout(async () => {
      try {
        const payload = {
          items,
          delivery_address: deliveryAddress,
          payment_method: "razorpay",
        };

        console.log("🎯 Placing Razorpay order:", payload);
        const response = await ordersAPI.create(user.id, payload);
        console.log("✅ Order created:", response.data);

        if (cartItems) {
          const sellerIds = [
            ...new Set(cartItems.map((it) => it.product?.seller_id).filter(id => id && id !== "unknown")),
          ];
          sellerIds.forEach((sid) => {
            if (loadRetailerStats) loadRetailerStats(sid);
          });
        }

        setShowRazorpay(false);
        toast.success("Razorpay payment successful!");
        navigate(`/order/${response.data.id}`);
      } catch (error) {
        console.error("❌ Razorpay order error:", error);
        toast.error("Failed to complete order. Please try again.");
        setShowRazorpay(false);
      }
    }, 1800);
  };

  if (!items || !deliveryAddress) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-16 text-center">
          <p className="text-muted-foreground mb-4">No payment information found.</p>
          <Button onClick={() => navigate("/cart")} className="bg-primary hover:bg-primary/95 text-white">Go to Cart</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 py-8">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6 text-muted-foreground hover:bg-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4 mr-2" /> Back
        </Button>

        <div className="grid md:grid-cols-5 gap-8">
          
          {/* LEFT: PAYMENT OPTION SELECTOR */}
          <div className="md:col-span-3 space-y-6">
            <div className="mb-2">
              <h1 className="text-3xl font-bold text-foreground">Select Payment Method</h1>
              <p className="text-muted-foreground mt-1">Complete your purchase securely</p>
            </div>

            {/* Selector Buttons */}
            <div className="flex gap-4 p-1.5 bg-muted rounded-2xl border border-border">
              <button
                onClick={() => setPaymentMode("razorpay")}
                className={`flex-1 py-3 px-4 text-center font-semibold text-sm rounded-xl transition ${
                  paymentMode === "razorpay"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Razorpay Secure
              </button>
              <button
                onClick={() => setPaymentMode("card")}
                className={`flex-1 py-3 px-4 text-center font-semibold text-sm rounded-xl transition ${
                  paymentMode === "card"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Credit / Debit Card
              </button>
            </div>

            {/* PAYMENT MODE DETAILS */}
            {paymentMode === "razorpay" ? (
              <Card className="bg-card border border-border shadow-md rounded-2xl overflow-hidden">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-foreground">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    Razorpay Checkout
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Pay instantly using UPI, Netbanking, Wallets, or Debit Cards via Razorpay secure gateway.
                    </p>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="rpPhone" className="text-muted-foreground text-xs font-semibold">Contact Phone</Label>
                        <Input
                          id="rpPhone"
                          placeholder="Phone number"
                          value={razorpayPhone}
                          onChange={(e) => setRazorpayPhone(e.target.value)}
                          className="bg-card border border-input rounded-xl text-foreground"
                        />
                      </div>
                      <div>
                        <Label htmlFor="rpEmail" className="text-muted-foreground text-xs font-semibold">Contact Email</Label>
                        <Input
                          id="rpEmail"
                          placeholder="Email address"
                          value={razorpayEmail}
                          onChange={(e) => setRazorpayEmail(e.target.value)}
                          className="bg-card border border-input rounded-xl text-foreground"
                        />
                      </div>
                    </div>
                  </div>

                  <Button
                    onClick={handleOpenRazorpay}
                    className="w-full bg-[#1351D8] text-white hover:bg-[#0f44bc] py-6 text-base font-bold shadow-md rounded-xl transition flex items-center justify-center gap-2"
                  >
                    Proceed to Razorpay Checkout
                  </Button>

                  <div className="flex items-center gap-2 justify-center text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Razorpay Secure 256-bit SSL Encryption</span>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <form onSubmit={handleDirectCardPayment}>
                <Card className="bg-card border border-border shadow-md rounded-2xl">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-foreground">
                      <CreditCard className="h-5 w-5 text-primary" />
                      Card Details
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {/* Card Number */}
                    <div>
                      <Label htmlFor="cardNumber" className="text-muted-foreground font-medium">Card Number</Label>
                      <Input
                        id="cardNumber"
                        type="text"
                        placeholder="1234 5678 9012 3456"
                        value={cardNumber}
                        onChange={handleCardNumberChange}
                        maxLength={19}
                        required
                        className="text-lg tracking-wider bg-card text-foreground border border-input rounded-xl"
                      />
                    </div>

                    {/* Cardholder Name */}
                    <div>
                      <Label htmlFor="cardName" className="text-muted-foreground font-medium">Cardholder Name</Label>
                      <Input
                        id="cardName"
                        type="text"
                        placeholder="JOHN DOE"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value.toUpperCase())}
                        required
                        className="bg-card text-foreground border border-input rounded-xl"
                      />
                    </div>

                    {/* Expiry and CVV */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="expiry" className="text-muted-foreground font-medium">Expiry Date</Label>
                        <Input
                          id="expiry"
                          type="text"
                          placeholder="MM/YY"
                          value={expiryDate}
                          onChange={handleExpiryChange}
                          maxLength={5}
                          required
                          className="bg-card text-foreground border border-input rounded-xl"
                        />
                      </div>

                      <div>
                        <Label htmlFor="cvv" className="text-muted-foreground font-medium">CVV</Label>
                        <Input
                          id="cvv"
                          type="text"
                          placeholder="123"
                          value={cvv}
                          onChange={handleCvvChange}
                          maxLength={3}
                          required
                          className="bg-card text-foreground border border-input rounded-xl"
                        />
                      </div>
                    </div>

                    {/* Security Notice */}
                    <div className="bg-muted p-3.5 rounded-xl border border-border flex items-start gap-2">
                      <Lock className="h-4 w-4 text-primary mt-0.5" />
                      <p className="text-xs text-muted-foreground">
                        Your payment information is encrypted and secure. We never store your card details.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </form>
            )}
          </div>

          {/* RIGHT: ORDER SUMMARY */}
          <div className="md:col-span-2">
            <Card className="sticky top-20 bg-card border border-border shadow-md rounded-2xl">
              <CardHeader>
                <CardTitle className="text-xl font-bold text-foreground">Order Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Items ({items?.length || 0})</span>
                    <span className="text-foreground font-medium">₹{formatPrice(total)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Delivery</span>
                    <span className="text-emerald-700 font-medium">FREE</span>
                  </div>
                  <div className="border-t border-border pt-3 flex justify-between font-bold text-lg text-foreground">
                    <span>Total</span>
                    <span className="text-primary font-extrabold">₹{formatPrice(total)}</span>
                  </div>
                </div>

                {paymentMode === "card" && (
                  <>
                    <Button
                      onClick={handleDirectCardPayment}
                      disabled={loading}
                      className="w-full bg-primary hover:bg-primary/95 text-white rounded-xl shadow-md py-3 font-semibold"
                    >
                      {loading ? "Processing Payment..." : `Pay ₹${formatPrice(total)}`}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      className="w-full mt-2 border-border text-foreground hover:bg-muted rounded-xl"
                      onClick={() => navigate("/checkout")}
                      disabled={loading}
                    >
                      Back to Checkout
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

        </div>
      </div>

      {/* ======================================================== */}
      {/* 🚀 HIGH FIDELITY SIMULATED RAZORPAY MODAL OVERLAY */}
      {/* ======================================================== */}
      {showRazorpay && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs transition-opacity duration-300">
          <div className="bg-[#121c2c] text-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col font-sans border border-[#2d3a4f]">
            
            {/* Header */}
            <div className="bg-[#182538] p-5 border-b border-[#2d3a4f] flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
                  <span className="bg-[#1351D8] text-xs px-1.5 py-0.5 rounded font-black text-white italic">R</span>
                  Razorpay Secure
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">Live MART - E-Commerce Purchase</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-400">Amount to Pay</p>
                <p className="text-lg font-extrabold text-[#3395FF]">₹{formatPrice(total)}</p>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 min-h-[300px] flex flex-col justify-between bg-[#111827]">
              
              {/* STEP 1: OPTIONS SELECTOR */}
              {razorpayStep === "options" && (
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold text-gray-300 mb-2">Select Payment Option</h4>
                  
                  <button
                    onClick={() => handleRazorpayOptionSelect("upi")}
                    className="w-full bg-[#1f2937] hover:bg-[#374151] border border-[#374151] p-4 rounded-xl flex items-center justify-between text-left transition"
                  >
                    <div>
                      <p className="font-bold text-sm text-white">UPI / QR</p>
                      <p className="text-xs text-gray-400">Pay using GPay, PhonePe, Paytm, BHIM</p>
                    </div>
                    <span className="text-lg">➡️</span>
                  </button>

                  <button
                    onClick={() => handleRazorpayOptionSelect("card")}
                    className="w-full bg-[#1f2937] hover:bg-[#374151] border border-[#374151] p-4 rounded-xl flex items-center justify-between text-left transition"
                  >
                    <div>
                      <p className="font-bold text-sm text-white">Card Payment</p>
                      <p className="text-xs text-gray-400">Visa, Mastercard, RuPay, Maestro</p>
                    </div>
                    <span className="text-lg">➡️</span>
                  </button>

                  <button
                    onClick={() => handleRazorpayOptionSelect("netbanking")}
                    className="w-full bg-[#1f2937] hover:bg-[#374151] border border-[#374151] p-4 rounded-xl flex items-center justify-between text-left transition"
                  >
                    <div>
                      <p className="font-bold text-sm text-white">Netbanking</p>
                      <p className="text-xs text-gray-400">SBI, HDFC, ICICI, AXIS, and others</p>
                    </div>
                    <span className="text-lg">➡️</span>
                  </button>

                  <div className="pt-2 text-center text-xs text-gray-400">
                    📧 Billing to: <span className="text-gray-300 font-semibold">{razorpayEmail}</span>
                  </div>
                </div>
              )}

              {/* STEP 2: UPI PAYMENT */}
              {razorpayStep === "upi" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-semibold text-gray-300">Enter UPI ID</h4>
                    <button onClick={() => setRazorpayStep("options")} className="text-xs text-[#3395FF] hover:underline">Back</button>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-gray-400 text-xs font-semibold">UPI ID / VPA</Label>
                    <Input
                      placeholder="username@bank"
                      value={razorpayUpiId}
                      onChange={(e) => setRazorpayUpiId(e.target.value)}
                      className="bg-[#1f2937] text-white border-[#374151] rounded-xl text-base"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-center">
                    <button onClick={() => setRazorpayUpiId("demo@okaxis")} className="bg-[#1f2937] p-2.5 rounded-lg border border-[#374151] hover:bg-[#374151]">demo@okaxis</button>
                    <button onClick={() => setRazorpayUpiId("pay@okicici")} className="bg-[#1f2937] p-2.5 rounded-lg border border-[#374151] hover:bg-[#374151]">pay@okicici</button>
                  </div>

                  <Button onClick={handleRazorpayPay} className="w-full bg-[#1351D8] hover:bg-[#0f44bc] text-white py-3 rounded-xl mt-4 font-bold">
                    Pay ₹{formatPrice(total)}
                  </Button>
                </div>
              )}

              {/* STEP 3: MOCK CARD OPTION */}
              {razorpayStep === "card" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-semibold text-gray-300">Enter Card Details</h4>
                    <button onClick={() => setRazorpayStep("options")} className="text-xs text-[#3395FF] hover:underline">Back</button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <Label className="text-gray-400 text-xs">Card Number</Label>
                      <Input placeholder="4111 2222 3333 4444" className="bg-[#1f2937] text-white border-[#374151]" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-gray-400 text-xs">Expiry Date</Label>
                        <Input placeholder="MM/YY" className="bg-[#1f2937] text-white border-[#374151]" />
                      </div>
                      <div>
                        <Label className="text-gray-400 text-xs">CVV</Label>
                        <Input placeholder="123" className="bg-[#1f2937] text-white border-[#374151]" />
                      </div>
                    </div>
                  </div>

                  <Button onClick={handleRazorpayPay} className="w-full bg-[#1351D8] hover:bg-[#0f44bc] text-white py-3 rounded-xl mt-4 font-bold">
                    Pay ₹{formatPrice(total)}
                  </Button>
                </div>
              )}

              {/* STEP 4: NETBANKING SELECTOR */}
              {razorpayStep === "netbanking" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-semibold text-gray-300">Select Netbanking Bank</h4>
                    <button onClick={() => setRazorpayStep("options")} className="text-xs text-[#3395FF] hover:underline">Back</button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button onClick={handleRazorpayPay} className="bg-[#1f2937] hover:bg-[#374151] p-3 rounded-lg border border-[#374151] text-left">SBI</button>
                    <button onClick={handleRazorpayPay} className="bg-[#1f2937] hover:bg-[#374151] p-3 rounded-lg border border-[#374151] text-left">HDFC Bank</button>
                    <button onClick={handleRazorpayPay} className="bg-[#1f2937] hover:bg-[#374151] p-3 rounded-lg border border-[#374151] text-left">ICICI Bank</button>
                    <button onClick={handleRazorpayPay} className="bg-[#1f2937] hover:bg-[#374151] p-3 rounded-lg border border-[#374151] text-left">Axis Bank</button>
                  </div>

                  <p className="text-center text-xs text-gray-500 italic mt-4">Selecting a bank will forward you to their secure portal.</p>
                </div>
              )}

              {/* STEP 5: OTP VERIFICATION */}
              {razorpayStep === "otp" && (
                <div className="space-y-4 text-center py-2">
                  <Smartphone className="h-12 w-12 mx-auto text-[#3395FF] mb-2 animate-bounce" />
                  <h4 className="text-base font-bold text-white">Enter OTP Verification</h4>
                  <p className="text-xs text-gray-400 px-4">
                    A secure 6-digit transaction passcode has been simulated to <strong>+91 ******{razorpayPhone.slice(-4)}</strong>.
                  </p>

                  <div className="max-w-xs mx-auto mt-4">
                    <Input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={razorpayOtp}
                      onChange={(e) => setRazorpayOtp(e.target.value.replace(/[^0-9]/gi, ""))}
                      maxLength={6}
                      className="bg-[#1f2937] text-white border-[#374151] text-center text-lg tracking-widest font-mono"
                    />
                  </div>

                  <div className="flex justify-center gap-3 pt-2 text-xs">
                    <button onClick={() => setRazorpayOtp("123456")} className="text-[#3395FF] hover:underline font-semibold">Auto-fill Demo OTP</button>
                  </div>

                  <Button onClick={handleRazorpayOtpSubmit} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl mt-4 font-bold">
                    Verify & Pay ₹{formatPrice(total)}
                  </Button>
                </div>
              )}

              {/* STEP 6: LOADING PORTAL SCREEN */}
              {razorpayStep === "loading_bank" && (
                <div className="text-center py-10 space-y-4">
                  <Loader2 className="h-12 w-12 text-[#3395FF] mx-auto animate-spin" />
                  <div>
                    <h4 className="text-base font-bold text-white">Authorizing Transaction</h4>
                    <p className="text-xs text-gray-400 mt-1">Contacting acquiring bank network...</p>
                  </div>
                </div>
              )}

              {/* STEP 7: SUCCESS VIEW */}
              {razorpayStep === "success" && (
                <div className="text-center py-8 space-y-4">
                  <div className="h-16 w-16 bg-emerald-500/20 text-emerald-500 rounded-full flex items-center justify-center mx-auto border-2 border-emerald-500 animate-pulse">
                    <Check className="h-10 w-10 stroke-[3]" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-white">Payment Successful</h4>
                    <p className="text-xs text-emerald-400 mt-1">Transaction ID: pay_mock_{Math.random().toString(36).substr(2, 9)}</p>
                  </div>
                  <p className="text-xs text-gray-400 italic pt-2">Redirecting to order summary page...</p>
                </div>
              )}

              {/* Footer Button Cancel */}
              {razorpayStep !== "loading_bank" && razorpayStep !== "success" && (
                <div className="border-t border-[#2d3a4f] pt-4 mt-6 flex justify-between items-center">
                  <span className="text-xs text-gray-400 flex items-center gap-1">
                    🔒 Secure Connection
                  </span>
                  <button
                    onClick={() => setShowRazorpay(false)}
                    className="text-xs text-red-400 hover:underline hover:text-red-300 font-semibold"
                  >
                    Cancel Payment
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentPage;
