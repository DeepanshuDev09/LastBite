import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import GuestLayout from "./components/GuestLayout.jsx";
import RequireRole from "./components/RequireRole.jsx";
import RoleLayout from "./components/RoleLayout.jsx";
import { AppProvider } from "./context/AppContext.jsx";
import { Login, Signup } from "./pages/Auth.jsx";
import Browse from "./pages/customer/Browse.jsx";
import ListingDetail from "./pages/customer/ListingDetail.jsx";
import MyBooking from "./pages/customer/MyBooking.jsx";
import CustomerDashboard from "./pages/customer/Dashboard.jsx";
import Landing from "./pages/Landing.jsx";
import Donations from "./pages/ngo/Donations.jsx";
import AddListing from "./pages/seller/AddListing.jsx";
import Dashboard from "./pages/seller/Dashboard.jsx";
import Listings from "./pages/seller/Listings.jsx";
import Orders from "./pages/seller/Orders.jsx";
import VerifyCode from "./pages/seller/VerifyCode.jsx";
import SellerRatings from "./pages/seller/Ratings.jsx";
import ShopLocation from "./pages/seller/ShopLocation.jsx";
import "./theme.css";
import "./styles.css";

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route element={<GuestLayout />}>
        <Route path="/browse" element={<Browse guest />} />
        <Route path="/browse/listings/:listingId" element={<ListingDetail guest />} />
      </Route>
      <Route element={<RequireRole role="customer" />}>
        <Route path="/customer" element={<RoleLayout role="customer" />}>
          <Route index element={<CustomerDashboard />} />
          <Route path="browse" element={<Browse />} />
          <Route path="listings/:listingId" element={<ListingDetail />} />
          <Route path="bookings" element={<Navigate to="latest" replace />} />
          <Route path="bookings/:bookingId" element={<MyBooking />} />
        </Route>
      </Route>
      <Route element={<RequireRole role="seller" />}>
        <Route path="/seller" element={<RoleLayout role="seller" />}>
          <Route index element={<Dashboard />} />
          <Route path="listings/new" element={<AddListing />} />
          <Route path="listings" element={<Listings />} />
          <Route path="orders" element={<Orders />} />
          <Route path="verify" element={<VerifyCode />} />
          <Route path="ratings" element={<SellerRatings />} />
          <Route path="location" element={<ShopLocation />} />
        </Route>
      </Route>
      <Route element={<RequireRole role="ngo" />}>
        <Route path="/ngo" element={<RoleLayout role="ngo" />}>
          <Route index element={<Donations />} />
          <Route path="donations" element={<Donations />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return <AppProvider><AppRoutes /></AppProvider>;
}
