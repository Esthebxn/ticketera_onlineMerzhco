import { useEffect } from 'react'
import { BrowserRouter as Router, Link, Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import EventDetails from './pages/EventDetails'
import EventSlotPage from './pages/EventSlotPage'
import FeaturedEventPage from './pages/FeaturedEventPage'
import AuthPage from './pages/AuthPage'
import FootballPage from './pages/FootballPage'
import CategoryPage from './pages/CategoryPage'
import CartPage from './pages/CartPage'
import CreateEventPage from './pages/CreateEventPage'
import EventsPage from './pages/EventsPage'
import HelpPage from './pages/HelpPage'
import FooterInfoPage from './pages/FooterInfoPage'
import { CartProvider } from './context/CartContext'
import './index.css'

function RouteScroll() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, navigationType])
  return null
}

function App() {
  return (
    <Router>
      <CartProvider><div className="app">
        <RouteScroll />
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/eventos" element={<EventsPage />} />
            <Route path="/ayuda" element={<HelpPage />} />
            <Route path="/sobre-nosotros" element={<FooterInfoPage />} />
            <Route path="/blog" element={<FooterInfoPage />} />
            <Route path="/cookies" element={<FooterInfoPage />} />
            <Route path="/privacidad" element={<FooterInfoPage />} />
            <Route path="/terminos" element={<FooterInfoPage />} />
            <Route path="/contacto" element={<FooterInfoPage />} />
            <Route path="/evento/:id" element={<EventDetails />} />
            <Route path="/espacio/:slotId" element={<EventSlotPage />} />
            <Route path="/evento-destacado/:id" element={<FeaturedEventPage />} />
            <Route path="/partido/:id" element={<EventDetails footballOnly />} />
            <Route path="/iniciar-sesion" element={<AuthPage key="login" />} />
            <Route path="/registro" element={<AuthPage key="register" />} />
            <Route path="/futbol" element={<FootballPage />} />
            <Route path="/categoria/:categoryId" element={<CategoryPage />} />
            <Route path="/carrito" element={<CartPage />} />
            <Route path="/crear-evento" element={<CreateEventPage />} />
            <Route path="*" element={<section className="page-not-found"><h1>Página no encontrada</h1><p>Es posible que la dirección haya cambiado.</p><Link to="/eventos">Explorar eventos</Link></section>} />
          </Routes>
        </main>
        <Footer />
      </div>
      </CartProvider>
    </Router>
  )
}

export default App
