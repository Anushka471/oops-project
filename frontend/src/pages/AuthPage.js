import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { authAPI } from "@/api/api";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Store, ArrowLeft, Mail, Lock, Phone, Home, Shield } from "lucide-react";
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import axios from "axios";

const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID || "";
const GOOGLE_OAUTH_ENABLED = GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== "your-google-client-id.apps.googleusercontent.com" && GOOGLE_CLIENT_ID.includes(".apps.googleusercontent.com");
const API_URL = process.env.REACT_APP_BACKEND_URL || "http://127.0.0.1:8000";

export default function AuthPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [registerData, setRegisterData] = useState({
    email: "",
    password: "",
    name: "",
    phone: "",
    role: "customer",
    address: "",
    pincode: "",
  });

  // OTP States
  const [showOTPLogin, setShowOTPLogin] = useState(false);
  const [otpEmail, setOtpEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  // Profile Completion Modal States
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [incompleteUser, setIncompleteUser] = useState(null);
  const [incompleteToken, setIncompleteToken] = useState(null);
  const [profileData, setProfileData] = useState({
    phone: "",
    address: "",
    pincode: "",
    role: "customer",
  });

  // Google Demo States
  const [showGoogleDemo, setShowGoogleDemo] = useState(false);
  const [demoEmail, setDemoEmail] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await authAPI.login(loginData);
      const { access_token, user } = response.data;
      login(user, access_token);
      toast.success("Login successful!");

      if (user.role === "customer") navigate("/customer/dashboard");
      else if (user.role === "retailer") navigate("/retailer/dashboard");
      else if (user.role === "wholesaler") navigate("/wholesaler/dashboard");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await authAPI.register(registerData);
      const { access_token, user } = response.data;
      login(user, access_token);
      toast.success("Registration successful!");

      if (user.role === "customer") navigate("/customer/dashboard");
      else if (user.role === "retailer") navigate("/retailer/dashboard");
      else if (user.role === "wholesaler") navigate("/wholesaler/dashboard");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  // OTP Handlers
  const handleSendOTP = async () => {
    if (!otpEmail) {
      toast.error("Please enter your email");
      return;
    }
    setLoading(true);
    try {
      await authAPI.sendOTP({ email: otpEmail, purpose: "login" });
      setOtpSent(true);
      toast.success("OTP sent to your email!");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp) {
      toast.error("Please enter the OTP");
      return;
    }
    setLoading(true);
    try {
      const response = await authAPI.verifyOTP({ email: otpEmail, otp });
      const { access_token, user } = response.data;
      login(user, access_token);
      toast.success("Login successful!");

      if (user.role === "customer") navigate("/customer/dashboard");
      else if (user.role === "retailer") navigate("/retailer/dashboard");
      else if (user.role === "wholesaler") navigate("/wholesaler/dashboard");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  // Google OAuth Handler
  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    try {
      const response = await authAPI.googleAuth(credentialResponse.credential);
      const { access_token, user, incomplete_profile } = response.data;
      
      if (incomplete_profile) {
        // Show profile completion modal
        setIncompleteUser(user);
        setIncompleteToken(access_token);
        setProfileData({
          phone: user.phone || "",
          address: user.address || "",
          pincode: user.pincode || "",
          role: user.role || "customer",
        });
        setShowProfileModal(true);
        toast.info("Please complete your profile");
      } else {
        // Profile complete, proceed to login
        login(user, access_token);
        toast.success("Google login successful!");

        if (user.role === "customer") navigate("/customer/dashboard");
        else if (user.role === "retailer") navigate("/retailer/dashboard");
        else if (user.role === "wholesaler") navigate("/wholesaler/dashboard");
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || "Google login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleProfileComplete = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Validate fields
      if (!profileData.phone || !profileData.address || !profileData.role) {
        toast.error("Please fill all required fields");
        setLoading(false);
        return;
      }

      // Update user profile
      await axios.put(
        `${API_URL}/api/users/${incompleteUser.id}/profile`,
        profileData
      );

      // Fetch updated user data
      const response = await axios.get(
        `${API_URL}/api/users/${incompleteUser.id}/profile`,
        { headers: { Authorization: `Bearer ${incompleteToken}` } }
      );

      const updatedUser = response.data || { ...incompleteUser, ...profileData };

      // Login with updated profile
      login(updatedUser, incompleteToken);
      toast.success("Profile completed successfully!");
      setShowProfileModal(false);

      if (updatedUser.role === "customer") navigate("/customer/dashboard");
      else if (updatedUser.role === "retailer") navigate("/retailer/dashboard");
      else if (updatedUser.role === "wholesaler") navigate("/wholesaler/dashboard");
    } catch (error) {
      toast.error("Failed to update profile");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    toast.error("Google login failed");
  };

  const handleGoogleDemoSubmit = (e) => {
    e.preventDefault();
    if (!demoEmail) return;
    setShowGoogleDemo(false);
    // Call success handler with a mock token
    handleGoogleSuccess({ credential: `mock-google-token-${demoEmail}` });
  };

  const content = (
    <div className="relative min-h-screen flex items-center justify-center bg-background overflow-hidden p-6 text-foreground">

      {/* Earthy soft green / brown blur blobs */}
      <motion.div
        className="absolute top-10 left-10 w-96 h-96 bg-primary/10 rounded-full blur-[120px] opacity-50"
        animate={{ x: [0, 40, -20, 0], y: [0, -30, 10, 0] }}
        transition={{ duration: 12, repeat: Infinity }}
      />
      <motion.div
        className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-amber-800/5 rounded-full blur-[140px] opacity-40"
        animate={{ x: [0, -50, 30, 0], y: [0, 40, -10, 0] }}
        transition={{ duration: 14, repeat: Infinity }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md z-10"
      >
        <div className="flex items-center justify-center mb-6 space-x-3">
          <Store className="h-10 w-10 text-primary" />
          <span className="text-4xl font-extrabold text-foreground tracking-tight">Live MART</span>
        </div>

        <Button variant="ghost" onClick={() => navigate("/")} className="text-muted-foreground hover:text-foreground mb-4 flex items-center gap-2">
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Button>

        <Card className="bg-card border border-border shadow-2xl rounded-3xl text-foreground">
          <CardHeader>
            <CardTitle className="text-2xl text-foreground font-bold">Welcome Back</CardTitle>
            <CardDescription className="text-muted-foreground">Sign in to your account to continue</CardDescription>
          </CardHeader>

          <CardContent>
            <Tabs defaultValue="login">
              <TabsList className="grid w-full grid-cols-2 bg-muted text-muted-foreground rounded-xl mb-6">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="register">Register</TabsTrigger>
              </TabsList>

              {/* LOGIN */}
              <TabsContent value="login">
                {!showOTPLogin ? (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="relative">
                      <Mail className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-10 bg-card border-input text-foreground py-6 rounded-xl"
                        type="email"
                        placeholder="Email Address"
                        value={loginData.email}
                        onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                        required
                      />
                    </div>

                    <div className="relative">
                      <Lock className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-10 bg-card border-input text-foreground py-6 rounded-xl"
                        type="password"
                        placeholder="Password"
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        required
                      />
                    </div>

                    <Button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary/95 text-white rounded-xl py-6 shadow-lg shadow-primary/10">
                      {loading ? "Logging in..." : "Login"}
                    </Button>

                    <div className="relative my-4">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-border" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-card px-2 text-muted-foreground">Or</span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowOTPLogin(true)}
                      className="w-full border-border text-foreground hover:bg-muted rounded-xl py-6"
                    >
                      <Shield className="mr-2 h-4 w-4 text-primary" />
                      Login with OTP
                    </Button>

                    {GOOGLE_OAUTH_ENABLED ? (
                      <div className="flex justify-center mt-4">
                        <GoogleLogin
                          onSuccess={handleGoogleSuccess}
                          onError={handleGoogleError}
                          theme="outline"
                          size="large"
                          text="signin_with"
                          shape="rectangular"
                        />
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowGoogleDemo(true)}
                        className="w-full border-border hover:bg-muted text-foreground rounded-xl py-6 flex items-center justify-center gap-2 mt-4"
                      >
                        <svg className="h-5 w-5" viewBox="0 0 24 24">
                          <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.97 1 12 1 7.24 1 3.2 3.86 1.34 8l3.96 3.07C6.31 7.8 8.94 5.04 12 5.04z" />
                          <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.4 3.57v2.96h3.87c2.26-2.08 3.56-5.15 3.56-8.68z" />
                          <path fill="#FBBC05" d="M5.3 14.93c-.24-.72-.38-1.5-.38-2.31s.14-1.59.38-2.31L1.34 7.24C.49 8.97 0 10.93 0 13s.49 4.03 1.34 5.76l3.96-3.83z" />
                          <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.87-2.96c-1.08.72-2.45 1.16-4.09 1.16-3.06 0-5.69-2.76-6.7-6.07L1.34 15.29C3.2 19.43 7.24 23 12 23z" />
                        </svg>
                        Sign in with Google (Demo)
                      </Button>
                    )}
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="relative">
                      <Mail className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-10 bg-card border-input text-foreground py-6 rounded-xl"
                        type="email"
                        placeholder="Enter your email"
                        value={otpEmail}
                        onChange={(e) => setOtpEmail(e.target.value)}
                        disabled={otpSent}
                        required
                      />
                    </div>

                    {!otpSent ? (
                      <Button
                        onClick={handleSendOTP}
                        disabled={loading}
                        className="w-full bg-primary hover:bg-primary/95 text-white rounded-xl py-6"
                      >
                        {loading ? "Sending..." : "Send OTP"}
                      </Button>
                    ) : (
                      <>
                        <div className="relative">
                          <Input
                            className="bg-card border-input text-foreground text-center text-2xl tracking-widest py-6 rounded-xl font-bold"
                            type="text"
                            placeholder="000000"
                            maxLength="6"
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.toUpperCase())}
                            required
                          />
                        </div>
                        <Button
                          onClick={handleVerifyOTP}
                          disabled={loading}
                          className="w-full bg-primary hover:bg-primary/95 text-white rounded-xl py-6"
                        >
                          {loading ? "Verifying..." : "Verify OTP"}
                        </Button>
                      </>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setShowOTPLogin(false);
                        setOtpSent(false);
                        setOtp("");
                        setOtpEmail("");
                      }}
                      className="w-full text-muted-foreground hover:text-foreground"
                    >
                      Back to password login
                    </Button>
                  </div>
                )}
              </TabsContent>

              {/* REGISTER */}
              <TabsContent value="register" className="space-y-4">
                <form onSubmit={handleRegister} className="space-y-4">

                  <div>
                    <Label className="text-muted-foreground">Full Name</Label>
                    <Input
                      className="bg-card border-input text-foreground rounded-xl"
                      type="text"
                      placeholder="John Doe"
                      value={registerData.name}
                      onChange={(e) => setRegisterData({ ...registerData, name: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-muted-foreground">Email</Label>
                    <Input
                      className="bg-card border-input text-foreground rounded-xl"
                      type="email"
                      placeholder="your@email.com"
                      value={registerData.email}
                      onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-muted-foreground">Phone</Label>
                    <Input
                      className="bg-card border-input text-foreground rounded-xl"
                      type="tel"
                      placeholder="+1234567890"
                      value={registerData.phone}
                      onChange={(e) => setRegisterData({ ...registerData, phone: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-muted-foreground">Password</Label>
                    <Input
                      className="bg-card border-input text-foreground rounded-xl"
                      type="password"
                      placeholder="Your password"
                      value={registerData.password}
                      onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-muted-foreground">Account Type</Label>
                    <Select
                      value={registerData.role}
                      onValueChange={(value) => setRegisterData({ ...registerData, role: value })}
                    >
                      <SelectTrigger className="bg-card border-input text-foreground rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="customer">Customer</SelectItem>
                        <SelectItem value="retailer">Retailer</SelectItem>
                        <SelectItem value="wholesaler">Wholesaler</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-muted-foreground">Address</Label>
                    <Input
                      className="bg-card border-input text-foreground rounded-xl"
                      type="text"
                      placeholder="Your address"
                      value={registerData.address}
                      onChange={(e) => setRegisterData({ ...registerData, address: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-muted-foreground">Pincode</Label>
                    <Input
                      className="bg-card border-input text-foreground rounded-xl"
                      type="text"
                      placeholder="Enter your pincode"
                      value={registerData.pincode}
                      onChange={(e) => setRegisterData({ ...registerData, pincode: e.target.value })}
                      required
                    />
                  </div>

                  <Button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary/95 text-white rounded-xl py-6 shadow-lg shadow-primary/10 mt-6">
                    {loading ? "Creating account..." : "Create Account"}
                  </Button>

                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-border" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">Or sign up with</span>
                    </div>
                  </div>

                  {GOOGLE_OAUTH_ENABLED ? (
                    <div className="flex justify-center">
                      <GoogleLogin
                        onSuccess={handleGoogleSuccess}
                        onError={handleGoogleError}
                        theme="outline"
                        size="large"
                        text="signup_with"
                        shape="rectangular"
                      />
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowGoogleDemo(true)}
                      className="w-full border-border hover:bg-muted text-foreground rounded-xl py-6 flex items-center justify-center gap-2"
                    >
                      <svg className="h-5 w-5" viewBox="0 0 24 24">
                        <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.97 1 12 1 7.24 1 3.2 3.86 1.34 8l3.96 3.07C6.31 7.8 8.94 5.04 12 5.04z" />
                        <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.4 3.57v2.96h3.87c2.26-2.08 3.56-5.15 3.56-8.68z" />
                        <path fill="#FBBC05" d="M5.3 14.93c-.24-.72-.38-1.5-.38-2.31s.14-1.59.38-2.31L1.34 7.24C.49 8.97 0 10.93 0 13s.49 4.03 1.34 5.76l3.96-3.83z" />
                        <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.87-2.96c-1.08.72-2.45 1.16-4.09 1.16-3.06 0-5.69-2.76-6.7-6.07L1.34 15.29C3.2 19.43 7.24 23 12 23z" />
                      </svg>
                      Sign up with Google (Demo)
                    </Button>
                  )}
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-4">
          OTP will be sent to your email (or logged in console for testing)
        </p>
      </motion.div>

      {/* Google Sign-In Demo Modal */}
      <Dialog open={showGoogleDemo} onOpenChange={setShowGoogleDemo}>
        <DialogContent className="sm:max-w-[400px] bg-card border-border text-foreground rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <svg className="h-6 w-6" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.97 1 12 1 7.24 1 3.2 3.86 1.34 8l3.96 3.07C6.31 7.8 8.94 5.04 12 5.04z" />
                <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.4 3.57v2.96h3.87c2.26-2.08 3.56-5.15 3.56-8.68z" />
                <path fill="#FBBC05" d="M5.3 14.93c-.24-.72-.38-1.5-.38-2.31s.14-1.59.38-2.31L1.34 7.24C.49 8.97 0 10.93 0 13s.49 4.03 1.34 5.76l3.96-3.83z" />
                <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.87-2.96c-1.08.72-2.45 1.16-4.09 1.16-3.06 0-5.69-2.76-6.7-6.07L1.34 15.29C3.2 19.43 7.24 23 12 23z" />
              </svg>
              Google Sign-In (Demo)
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Select a mock Google account or type your email to simulate sign-in.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleGoogleDemoSubmit} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                className="w-full text-left justify-start border-border py-6 rounded-xl hover:bg-muted"
                onClick={() => {
                  setDemoEmail("john.doe@gmail.com");
                  handleGoogleSuccess({ credential: "mock-google-token-john.doe@gmail.com" });
                  setShowGoogleDemo(false);
                }}
              >
                <div className="flex flex-col">
                  <span className="font-semibold text-sm">John Doe</span>
                  <span className="text-xs text-muted-foreground">john.doe@gmail.com</span>
                </div>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full text-left justify-start border-border py-6 rounded-xl hover:bg-muted"
                onClick={() => {
                  setDemoEmail("wh1@example.com");
                  handleGoogleSuccess({ credential: "mock-google-token-wh1@example.com" });
                  setShowGoogleDemo(false);
                }}
              >
                <div className="flex flex-col">
                  <span className="font-semibold text-sm">Wholesaler One</span>
                  <span className="text-xs text-muted-foreground">wh1@example.com</span>
                </div>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full text-left justify-start border-border py-6 rounded-xl hover:bg-muted"
                onClick={() => {
                  setDemoEmail("ret1@example.com");
                  handleGoogleSuccess({ credential: "mock-google-token-ret1@example.com" });
                  setShowGoogleDemo(false);
                }}
              >
                <div className="flex flex-col">
                  <span className="font-semibold text-sm">Retailer One</span>
                  <span className="text-xs text-muted-foreground">ret1@example.com</span>
                </div>
              </Button>
            </div>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or enter email</span>
              </div>
            </div>

            <div>
              <Input
                type="email"
                placeholder="email@example.com"
                value={demoEmail}
                onChange={(e) => setDemoEmail(e.target.value)}
                className="bg-card border-input rounded-xl text-foreground"
                required
              />
            </div>
            <Button type="submit" className="w-full bg-primary text-white hover:bg-primary/95 rounded-xl py-6">
              Continue
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Profile Completion Modal */}
      <Dialog open={showProfileModal} onOpenChange={setShowProfileModal}>
        <DialogContent className="sm:max-w-[500px] bg-card border-border text-foreground rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground">Complete Your Profile</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Please provide additional information to complete your registration
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleProfileComplete} className="space-y-4">
            <div>
              <Label htmlFor="profile-role" className="text-muted-foreground">Account Type *</Label>
              <Select
                value={profileData.role}
                onValueChange={(value) => setProfileData({ ...profileData, role: value })}
              >
                <SelectTrigger id="profile-role" className="bg-card border-input text-foreground rounded-xl">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="customer">Customer</SelectItem>
                  <SelectItem value="retailer">Retailer</SelectItem>
                  <SelectItem value="wholesaler">Wholesaler</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="profile-phone" className="text-muted-foreground">Phone Number *</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="profile-phone"
                  type="tel"
                  placeholder="Enter phone number"
                  value={profileData.phone}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                  className="pl-10 bg-card border-input text-foreground rounded-xl"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="profile-address" className="text-muted-foreground">Address *</Label>
              <div className="relative">
                <Home className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="profile-address"
                  type="text"
                  placeholder="Enter address"
                  value={profileData.address}
                  onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                  className="pl-10 bg-card border-input text-foreground rounded-xl"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="profile-pincode" className="text-muted-foreground">
                Pincode {profileData.role === "customer" && "(for retailer matching)"}
              </Label>
              <Input
                id="profile-pincode"
                type="text"
                placeholder="Enter pincode"
                value={profileData.pincode}
                onChange={(e) => setProfileData({ ...profileData, pincode: e.target.value })}
                className="bg-card border-input text-foreground rounded-xl"
              />
            </div>

            <Button type="submit" className="w-full bg-primary hover:bg-primary/95 text-white rounded-xl py-6 mt-4 shadow-lg shadow-primary/10" disabled={loading}>
              {loading ? "Completing Profile..." : "Complete Profile"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );

  return GOOGLE_OAUTH_ENABLED ? (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      {content}
    </GoogleOAuthProvider>
  ) : content;
}
