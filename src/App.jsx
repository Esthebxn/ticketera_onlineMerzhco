import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Link, Outlet, Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import EventDetails from './pages/EventDetails'
import EventSlotPage from './pages/EventSlotPage'
import FeaturedEventPage from './pages/FeaturedEventPage'
import AuthPage from './pages/AuthPage'
import { SocialCallback } from './pages/SocialAccess'
import AccountPage from './pages/AccountPage'
import { accountSections } from './accountSections'
import { getAuthToken, onAccountChange } from './services/api'
import CategoryPage from './pages/CategoryPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import CreateEventPage from './pages/CreateEventPage'
import PublishEventPage from './pages/PublishEventPage'
import EventsPage from './pages/EventsPage'
import GiveawayPage from './pages/GiveawayPage'
import { giveawayPath } from '../shared/bannerDefaults'
import HelpPage from './pages/HelpPage'
import FooterInfoPage from './pages/FooterInfoPage'
import ContactPage from './pages/ContactPage'
import { CartProvider } from './context/CartContext'
import './index.css'

function RouteScroll() {
  const { pathname, search } = useLocation()
  const helpSearch = pathname === '/ayuda' ? search : ''
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, helpSearch, navigationType])
  return null
}

function PublicLayout() {
  return (
    <>
      <main><Outlet /></main>
      <Footer />
    </>
  )
}

function App() {
  // Discard private views when a session ends or another tab changes accounts.
  const [sessionVersion, setSessionVersion] = useState(0)
  useEffect(() => {
    let token = getAuthToken()
    return onAccountChange(() => {
      const current = getAuthToken()
      if (current === token) return
      token = current
      window.sessionStorage.removeItem('merz-last-checkout-order')
      setSessionVersion((version) => version + 1)
    })
  }, [])

  return (
    <Router>
      <CartProvider>
        <div className="app">
          <RouteScroll />
          <Navbar key={sessionVersion} />
          <Routes>
            <Route path="/iniciar-sesion" element={<AuthPage key="login" />} />
            <Route path="/registro" element={<AuthPage key="register" registering />} />
            <Route path="/auth/:provider/callback" element={<SocialCallback />} />
            <Route element={<PublicLayout />}>
              {accountSections.map((section) => <Route key={section.path} path={section.path}
                element={<AccountPage key={section.path + sessionVersion} section={section} />} />)}
              <Route path="/" element={<Home />} />
              <Route path="/eventos" element={<EventsPage />} />
              <Route path="/eventos/:id" element={<EventDetails pageEvent />} />
              <Route path={giveawayPath} element={<GiveawayPage />} />
              <Route path="/ayuda" element={<HelpPage />} />
              <Route path="/ayuda/articulo/:slug" element={<HelpPage />} />
              <Route path="/sobre-nosotros" element={<FooterInfoPage />} />
              <Route path="/blog" element={<FooterInfoPage />} />
              <Route path="/cookies" element={<FooterInfoPage />} />
              <Route path="/privacidad" element={<FooterInfoPage />} />
              <Route path="/terminos" element={<FooterInfoPage />} />
              <Route path="/contacto" element={<ContactPage />} />
              <Route path="/libro-de-reclamaciones" element={<FooterInfoPage />} />
              <Route path="/evento/:id" element={<EventDetails />} />
              <Route path="/espacio/:slotId" element={<EventSlotPage />} />
              <Route path="/evento-destacado/:id" element={<FeaturedEventPage />} />
              <Route path="/partido/:id" element={<EventDetails footballOnly />} />
              <Route path="/futbol" element={<CategoryPage />} />
              <Route path="/categoria/:categoryId" element={<CategoryPage />} />
              <Route path="/carrito" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage key={sessionVersion} />} />
              <Route path="/crear-evento" element={<PublishEventPage />} />
              <Route path="/crear-evento/detalles" element={<CreateEventPage />} />
              <Route path="*" element={<section className="page-not-found"><h1>Página no encontrada</h1><p>Es posible que la dirección haya cambiado.</p><Link to="/eventos">Explorar eventos</Link></section>} />
            </Route>
          </Routes>
        </div>
      </CartProvider>
    </Router>
  )
}

export default App
