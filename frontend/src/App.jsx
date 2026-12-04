import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

import Layout from "./components/Layout.jsx";
import PublicAuthLayout from "./components/PublicAuthLayout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import SkeletonLoader from "./components/SkeletonLoader.jsx";

const Welcome = lazy(() => import("./pages/Welcome.jsx"));
const GetStarted = lazy(() => import("./pages/GetStarted.jsx"));

const Catalog = lazy(() => import("./pages/Catalog.jsx"));
const ProductDetail = lazy(() => import("./pages/ProductDetail.jsx"));
const AiAssistant = lazy(() => import("./pages/AiAssistant.jsx"));
const Cart = lazy(() => import("./pages/Cart.jsx"));
const Checkout = lazy(() => import("./pages/Checkout.jsx"));
const PaymentReturn = lazy(() => import("./pages/PaymentReturn.jsx"));
const Orders = lazy(() => import("./pages/Orders.jsx"));
const OrderDetail = lazy(() => import("./pages/OrderDetail.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const Account = lazy(() => import("./pages/Account.jsx"));
const Home = lazy(() => import("./pages/Home.jsx"));
const CourseLists = lazy(() => import("./pages/CourseLists.jsx"));
const CourseListDetail = lazy(() => import("./pages/CourseListDetail.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));

const AdminLayout = lazy(() => import("./pages/admin/AdminLayout.jsx"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard.jsx"));
const AdminBooks = lazy(() => import("./pages/admin/AdminBooks.jsx"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders.jsx"));
const AdminCoupons = lazy(() => import("./pages/admin/AdminCoupons.jsx"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories.jsx"));
const AdminStockLog = lazy(() => import("./pages/admin/AdminStockLog.jsx"));

export default function App() {
  return (
    <Suspense fallback={<SkeletonLoader variant="list" count={3} />}>
      <Routes>

        {/* Public welcome and entry pages */}
        <Route path="/" element={<Welcome />} />
        <Route path="/get-started" element={<GetStarted />} />

        {/* Public authentication pages */}
        <Route element={<PublicAuthLayout />}>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
        </Route>

        {/* Customer routes: login required */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>

            <Route path="store" element={<Home />} />

            <Route path="products" element={<Catalog />} />
            <Route path="products/:id" element={<ProductDetail />} />

            <Route path="ai-assistant" element={<AiAssistant />} />

            <Route path="cart" element={<Cart />} />

            <Route path="course-lists" element={<CourseLists />} />
            <Route path="course-lists/:code" element={<CourseListDetail />} />

            <Route path="checkout" element={<Checkout />} />

            <Route
              path="payment/success"
              element={<PaymentReturn outcome="success" />}
            />

            <Route
              path="payment/cancelled"
              element={<PaymentReturn outcome="cancelled" />}
            />

            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />

            <Route path="account" element={<Account />} />

          </Route>
        </Route>

        {/* Admin routes: admin account required */}
        <Route element={<ProtectedRoute adminOnly />}>
          <Route element={<Layout />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="books" element={<AdminBooks />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="coupons" element={<AdminCoupons />} />
              <Route path="stock-log" element={<AdminStockLog />} />
            </Route>
          </Route>
        </Route>

        {/* Unknown routes */}
        <Route path="*" element={<NotFound />} />

      </Routes>
    </Suspense>
  );
}