import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext.jsx';
import DemoBanner from './components/DemoBanner.jsx';
import Navbar from './components/Navbar.jsx';
import Home from './pages/Home.jsx';
import Results from './pages/Results.jsx';
import MapView from './pages/MapView.jsx';
import HospitalProfile from './pages/HospitalProfile.jsx';
import DoctorResults from './pages/DoctorResults.jsx';
import Login from './pages/Login.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import About from './pages/About.jsx';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <DemoBanner />
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/results" element={<Results />} />
            <Route path="/prescription" element={<Navigate to="/" replace />} />
            <Route path="/doctors" element={<DoctorResults />} />
            <Route path="/map" element={<MapView />} />
            <Route path="/hospital/:id" element={<HospitalProfile />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
      </BrowserRouter>
    </AppProvider>
  );
}
