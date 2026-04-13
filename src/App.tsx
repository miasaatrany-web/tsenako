// TsenaKo App - v1.0.1 - Vercel Fix
import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, Navigate, useParams } from 'react-router-dom';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, User, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, onSnapshot, query, orderBy, addDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile, Product, Order } from './types';
import { Toaster, toast } from 'sonner';
import { ShoppingCart, User as UserIcon, LogOut, Package, Home, Search, Plus, Trash2, ChevronRight, Menu, X, ExternalLink, Eye, EyeOff, Mail, Lock, UserPlus, Sparkles } from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';

// Initialize Gemini lazily to avoid crash if process is undefined at module load
let genAIInstance: GoogleGenAI | null = null;
const getGenAI = () => {
  if (!genAIInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
      
    if (!apiKey) {
      throw new Error("La clé API Gemini n'est pas configurée. Veuillez l'ajouter dans les variables d'environnement (GEMINI_API_KEY).");
    }
    genAIInstance = new GoogleGenAI({ apiKey });
  }
  return genAIInstance;
};

// --- Contexts ---
const AuthContext = createContext<{
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
}>({ user: null, profile: null, loading: true, isAdmin: false });

const CartContext = createContext<{
  cart: { product: Product; quantity: number }[];
  addToCart: (product: Product) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, delta: number) => void;
  clearCart: () => void;
  total: number;
}>({ cart: [], addToCart: () => {}, removeFromCart: () => {}, updateQuantity: () => {}, clearCart: () => {}, total: 0 });

// --- Components ---

const Navbar = () => {
  const { user, profile, isAdmin } = useContext(AuthContext);
  const { cart } = useContext(CartContext);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const handleLogout = () => signOut(auth);

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-brand-gradient rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg">
              T
            </div>
            <span className="text-2xl font-black text-brand-gradient">
              TsenaKo
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-3">
            <Link 
              to="/" 
              className="flex items-center gap-2 bg-gray-100 text-gray-700 px-4 py-2 rounded-xl font-bold hover:bg-brand-violet hover:text-white transition-all shadow-sm"
            >
              <Home size={18} /> Accueil
            </Link>
            
            {isAdmin && (
              <Link 
                to="/admin" 
                className="flex items-center gap-2 bg-red-50 text-red-600 px-4 py-2 rounded-xl font-bold hover:bg-red-600 hover:text-white transition-all shadow-sm"
              >
                <Package size={18} /> Admin
              </Link>
            )}

            <Link 
              to="/cart" 
              className="relative flex items-center gap-2 bg-blue-50 text-blue-600 px-4 py-2 rounded-xl font-bold hover:bg-blue-600 hover:text-white transition-all shadow-sm"
            >
              <ShoppingCart size={18} /> Panier
              {cart.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-brand-red text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-white shadow-md">
                  {cart.reduce((acc, item) => acc + item.quantity, 0)}
                </span>
              )}
            </Link>

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
                <div className="flex flex-col items-end mr-2">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">
                    {isAdmin ? "Administrateur" : "Client Premium"}
                  </span>
                  <span className="text-xs font-bold text-gray-900 truncate max-w-[80px] leading-none">
                    {user.displayName?.split(' ')[0]}
                  </span>
                </div>
                <img src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}&background=random`} alt="" className="w-9 h-9 rounded-xl ring-2 ring-brand-violet/10 object-cover" />
                <button 
                  onClick={handleLogout} 
                  className="flex items-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-xl font-bold hover:bg-brand-red transition-all shadow-md active:scale-95"
                >
                  <LogOut size={18} /> Quitter
                </button>
              </div>
            ) : (
              <button 
                onClick={() => setIsAuthModalOpen(true)} 
                className="bg-brand-violet text-white px-6 py-2 rounded-xl font-bold hover:bg-brand-violet/90 transition-all shadow-lg active:scale-95"
              >
                Connexion
              </button>
            )}
          </div>

          {/* Mobile Toggle */}
          <button className="md:hidden p-2 text-gray-600" onClick={() => setIsMenuOpen(!isMenuOpen)}>
            {isMenuOpen ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-b border-gray-100 overflow-hidden"
          >
            <div className="px-4 py-6 space-y-4">
              <Link to="/" onClick={() => setIsMenuOpen(false)} className="block text-lg font-medium text-gray-700">Accueil</Link>
              {isAdmin && (
                <Link to="/admin" onClick={() => setIsMenuOpen(false)} className="block text-lg font-medium text-gray-700">Admin</Link>
              )}
              <Link to="/cart" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 text-lg font-medium text-gray-700">
                Panier ({cart.length})
              </Link>
              {user ? (
                <button onClick={() => { handleLogout(); setIsMenuOpen(false); }} className="flex items-center gap-2 text-lg font-medium text-red-600">
                  Déconnexion
                </button>
              ) : (
                <button onClick={() => { setIsAuthModalOpen(true); setIsMenuOpen(false); }} className="w-full bg-violet-600 text-white py-3 rounded-xl font-bold">
                  Connexion
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </nav>
  );
};

const AuthModal = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      // Force account selection to avoid auto-login issues
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
      onClose();
    } catch (error: any) {
      console.error("Détails de l'erreur Google Auth:", error);
      
      if (error.code === 'auth/unauthorized-domain') {
        toast.error("Domaine non autorisé ! Ajoutez l'URL de ce site dans la console Firebase (Authentication > Settings > Authorized domains).", {
          duration: 10000,
        });
      } else if (error.code === 'auth/popup-blocked') {
        toast.error("Le popup a été bloqué par votre navigateur. Veuillez autoriser les popups pour ce site.");
      } else {
        toast.error("Erreur de connexion Google : " + (error.message || "Vérifiez votre configuration"));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
        toast.success("Bon retour !");
      } else if (mode === 'signup') {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, { displayName: name });
        toast.success("Compte créé avec succès !");
      } else {
        await sendPasswordResetEmail(auth, email);
        toast.success("Email de réinitialisation envoyé !");
        setMode('login');
      }
      if (mode !== 'forgot') onClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Une erreur est survenue");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="relative bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
      >
        <div className="p-8 md:p-10">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-black text-gray-900 mb-2">
              {mode === 'login' ? 'Bon retour !' : mode === 'signup' ? 'Créer un compte' : 'Mot de passe oublié'}
            </h2>
            <p className="text-gray-500 font-medium">
              {mode === 'login' ? 'Connectez-vous pour continuer' : mode === 'signup' ? 'Rejoignez TsenaKo aujourd\'hui' : 'Entrez votre email pour réinitialiser'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="relative">
                <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Nom complet"
                  required
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-brand-violet rounded-2xl pl-12 pr-4 py-4 outline-none transition-all font-medium"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="email"
                placeholder="Email"
                required
                className="w-full bg-gray-50 border-2 border-transparent focus:border-brand-violet rounded-2xl pl-12 pr-4 py-4 outline-none transition-all font-medium"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {mode !== 'forgot' && (
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Mot de passe"
                  required
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-brand-violet rounded-2xl pl-12 pr-12 py-4 outline-none transition-all font-medium"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-brand-violet transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            )}

            {mode === 'login' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-sm font-bold text-brand-violet hover:underline"
                >
                  Mot de passe oublié ?
                </button>
              </div>
            )}

            <button
              disabled={loading}
              className="w-full bg-brand-gradient text-white py-4 rounded-2xl font-black text-lg shadow-xl hover:opacity-90 transition-all active:scale-95 disabled:opacity-50"
            >
              {loading ? 'Chargement...' : mode === 'login' ? 'Se connecter' : mode === 'signup' ? 'S\'inscrire' : 'Réinitialiser'}
            </button>
          </form>

          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-100"></div></div>
            <div className="relative flex justify-center text-sm"><span className="px-4 bg-white text-gray-400 font-bold">OU</span></div>
          </div>

          <button
            onClick={handleGoogleLogin}
            className="w-full bg-white border-2 border-gray-100 text-gray-700 py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:border-brand-violet hover:text-brand-violet transition-all shadow-sm active:scale-95"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continuer avec Google
          </button>

          <div className="mt-8 text-center">
            <button
              onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
              className="text-gray-500 font-bold hover:text-brand-violet transition-colors"
            >
              {mode === 'login' ? 'Pas encore de compte ? S\'inscrire' : 'Déjà un compte ? Se connecter'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

interface ProductCardProps {
  product: Product;
}

const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addToCart } = useContext(CartContext);
  const navigate = useNavigate();

  return (
    <motion.div
      whileHover={{ y: -5 }}
      className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border border-gray-100 group"
    >
      <div className="aspect-square relative overflow-hidden bg-gray-50 cursor-pointer" onClick={() => navigate(`/product/${product.id}`)}>
        <img
          src={product.imageUrl || 'https://picsum.photos/seed/product/400/400'}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
          referrerPolicy="no-referrer"
        />
        {product.images && product.images.length > 0 && (
          <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm p-1.5 rounded-lg shadow-sm border border-gray-100">
            <Plus size={14} className="text-violet-600" />
          </div>
        )}
        <div className="absolute top-3 left-3 flex flex-col gap-1">
          <span className="bg-white/90 backdrop-blur-sm text-gray-900 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm border border-gray-100">
            {product.category}
          </span>
          <span className={cn(
            "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm border self-start",
            product.origin === 'Chine' ? "bg-red-50 text-red-600 border-red-100" :
            product.origin === 'Madagascar' ? "bg-green-50 text-green-600 border-green-100" :
            "bg-blue-50 text-blue-600 border-blue-100"
          )}>
            {product.origin === 'Chine' ? '🇨🇳 Chine' : product.origin === 'Madagascar' ? '🇲🇬 Mada' : '🇪🇺 Europe'}
          </span>
        </div>
        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      <div className="p-4">
        <h3 className="font-bold text-gray-900 text-lg mb-1 truncate">{product.name}</h3>
        <p className="text-2xl font-black text-violet-600 mb-4">
          {product.finalPrice.toLocaleString()} <span className="text-sm font-bold">Ar</span>
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => { addToCart(product); toast.success("Ajouté au panier"); }}
            className="bg-gray-100 text-gray-900 py-3 rounded-xl font-bold text-sm hover:bg-gray-200 transition-colors border border-gray-200"
          >
            + Panier
          </button>
          <button
            onClick={() => { addToCart(product); navigate('/cart'); }}
            className="bg-brand-gradient text-white py-3 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity shadow-md"
          >
            Acheter
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const HomeView = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Tous');
  const [origin, setOrigin] = useState<'Tous' | 'Chine' | 'Madagascar' | 'Europe'>('Tous');
  const { user } = useContext(AuthContext);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      setProducts(snapshot.docs.map(doc => {
        const data = doc.data();
        return { 
          id: doc.id, 
          ...data,
          origin: data.origin || 'Chine' // Default to Chine for existing products
        } as Product;
      }));
    });
  }, []);

  const filteredProducts = products.filter(p =>
    (category === 'Tous' || p.category === category) &&
    (origin === 'Tous' || p.origin === origin) &&
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const categories = ['Tous', ...new Set(products.map(p => p.category))];
  const origins = [
    { id: 'Tous', label: 'Toutes les origines', icon: '🌍' },
    { id: 'Chine', label: 'Chine', icon: '🇨🇳' },
    { id: 'Madagascar', label: 'Madagascar', icon: '🇲🇬' },
    { id: 'Europe', label: 'Europe', icon: '🇪🇺' }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Hero */}
      <div className="bg-brand-gradient rounded-[2rem] p-8 md:p-16 text-white mb-12 relative overflow-hidden shadow-2xl">
        <div className="relative z-10 max-w-2xl">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl md:text-6xl font-black mb-6 leading-tight"
          >
            Le meilleur du shopping à Madagascar 🇲🇬
          </motion.h1>
          <p className="text-lg md:text-xl text-white/90 mb-8 font-medium">
            Des milliers de produits importés directement pour vous. Simple, rapide et sécurisé.
          </p>
          
          {!user && (
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="mb-8 p-6 bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl inline-block"
            >
              <h3 className="text-xl font-bold mb-4">Prêt à commander ?</h3>
              <button 
                onClick={() => setIsAuthModalOpen(true)} 
                className="flex items-center gap-3 bg-white text-gray-900 px-8 py-4 rounded-2xl font-black text-lg hover:bg-gray-100 transition-all shadow-2xl active:scale-95"
              >
                <UserPlus size={24} className="text-brand-violet" />
                Créer un compte client
              </button>
            </motion.div>
          )}

          <div className="relative max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Rechercher un produit..."
              className="w-full bg-white text-gray-900 pl-12 pr-4 py-4 rounded-2xl focus:outline-none focus:ring-4 focus:ring-white/30 shadow-lg text-lg"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        {/* Abstract shapes */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-red/20 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl" />
      </div>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

      {/* Origin Selector */}
      <div className="mb-8">
        <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4">Provenance des produits</h3>
        <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          {origins.map(o => (
            <button
              key={o.id}
              onClick={() => setOrigin(o.id as any)}
              className={cn(
                "flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all border-2 whitespace-nowrap",
                origin === o.id
                  ? "bg-gray-900 border-gray-900 text-white shadow-xl scale-105"
                  : "bg-white border-gray-100 text-gray-600 hover:border-gray-300"
              )}
            >
              <span className="text-xl">{o.icon}</span>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div className="mb-8">
        <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4">Catégories</h3>
        <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={cn(
                "px-6 py-2.5 rounded-full font-bold whitespace-nowrap transition-all border-2",
                category === cat
                  ? "bg-violet-600 border-violet-600 text-white shadow-lg shadow-violet-200"
                  : "bg-white border-gray-100 text-gray-600 hover:border-violet-200"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {filteredProducts.map(product => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {filteredProducts.length === 0 && (
        <div className="text-center py-20">
          <div className="text-gray-300 mb-4 flex justify-center">
            <Search size={64} />
          </div>
          <h3 className="text-xl font-bold text-gray-900">Aucun produit trouvé</h3>
          <p className="text-gray-500">Essayez une autre recherche ou catégorie.</p>
        </div>
      )}
    </div>
  );
};

// --- App Component ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<{ product: Product; quantity: number }[]>([]);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const docRef = doc(db, 'users', u.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            uid: u.uid,
            email: u.email || '',
            displayName: u.displayName || '',
            role: u.email === 'miasaatrany@gmail.com' ? 'admin' : 'user',
            createdAt: new Date().toISOString()
          };
          await setDoc(docRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
  }, []);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const clearCart = () => setCart([]);

  const cartTotal = cart.reduce((acc, item) => acc + (item.product.finalPrice * item.quantity), 0);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
        <div className="w-12 h-12 border-4 border-violet-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin: profile?.role === 'admin' }}>
      <CartContext.Provider value={{ cart, addToCart, removeFromCart, updateQuantity, clearCart, total: cartTotal }}>
        <Router>
          <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
            <Navbar />
            <Routes>
              <Route path="/" element={<HomeView />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/cart" element={<CartView />} />
              <Route path="/checkout" element={<CheckoutView />} />
              <Route path="/admin/*" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
            </Routes>
            <Toaster position="top-center" richColors />
          </div>
        </Router>
      </CartContext.Provider>
    </AuthContext.Provider>
  );
}

// --- Views ---

const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const { addToCart } = useContext(CartContext);
  const navigate = useNavigate();
  const [activeImage, setActiveImage] = useState<string>('');

  useEffect(() => {
    if (id) {
      getDoc(doc(db, 'products', id)).then(snap => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() } as Product;
          setProduct(data);
          setActiveImage(data.imageUrl);
        }
      });
    }
  }, [id]);

  if (!product) return <div className="p-20 text-center">Chargement...</div>;

  const allImages = [product.imageUrl, ...(product.images || [])];

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="grid md:grid-cols-2 gap-12 items-start">
        <div className="space-y-4">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="rounded-3xl overflow-hidden shadow-2xl bg-white aspect-square">
            <img src={activeImage} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </motion.div>
          
          {allImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
              {allImages.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(img)}
                  className={cn(
                    "w-20 h-20 rounded-xl overflow-hidden border-2 transition-all flex-shrink-0",
                    activeImage === img ? "border-violet-600 shadow-md scale-105" : "border-transparent opacity-60 hover:opacity-100"
                  )}
                >
                  <img src={img} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                </button>
              ))}
            </div>
          )}
        </div>

        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-8">
          <div>
            <span className="bg-violet-100 text-violet-700 px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-wider">
              {product.category}
            </span>
            <h1 className="text-4xl md:text-5xl font-black text-gray-900 mt-4 mb-2">{product.name}</h1>
            <p className="text-3xl font-black text-violet-600">
              {product.finalPrice.toLocaleString()} Ar
            </p>
          </div>
          <div className="prose prose-lg text-gray-600">
            <p>{product.description}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 pt-8">
            <button
              onClick={() => { addToCart(product); toast.success("Ajouté au panier"); }}
              className="flex-1 bg-gray-900 text-white py-5 rounded-2xl font-black text-lg hover:bg-gray-800 transition-all active:scale-95 shadow-xl"
            >
              Ajouter au panier
            </button>
            <button
              onClick={() => { addToCart(product); navigate('/cart'); }}
              className="flex-1 bg-brand-gradient text-white py-5 rounded-2xl font-black text-lg hover:opacity-90 transition-all active:scale-95 shadow-xl"
            >
              Commander maintenant
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

const CartView = () => {
  const { cart, removeFromCart, updateQuantity, total } = useContext(CartContext);
  const navigate = useNavigate();

  if (cart.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6 text-gray-400">
          <ShoppingCart size={48} />
        </div>
        <h2 className="text-3xl font-black text-gray-900 mb-4">Votre panier est vide</h2>
        <p className="text-gray-500 mb-8 max-w-md mx-auto">
          Découvrez nos produits et commencez votre shopping dès maintenant !
        </p>
        <Link to="/" className="inline-block bg-violet-600 text-white px-10 py-4 rounded-2xl font-bold text-lg hover:bg-violet-700 transition-all shadow-lg">
          Voir les produits
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-black text-gray-900 mb-10">Mon Panier</h1>
      <div className="space-y-6">
        {cart.map(item => (
          <div key={item.product.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <img src={item.product.imageUrl} className="w-24 h-24 rounded-xl object-cover" alt="" referrerPolicy="no-referrer" />
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-lg truncate">{item.product.name}</h3>
              <p className="text-violet-600 font-black">{item.product.finalPrice.toLocaleString()} Ar</p>
            </div>
            <div className="flex items-center gap-3 bg-gray-50 p-2 rounded-xl">
              <button onClick={() => updateQuantity(item.product.id, -1)} className="w-8 h-8 flex items-center justify-center bg-white rounded-lg shadow-sm font-bold">-</button>
              <span className="font-bold w-6 text-center">{item.quantity}</span>
              <button onClick={() => updateQuantity(item.product.id, 1)} className="w-8 h-8 flex items-center justify-center bg-white rounded-lg shadow-sm font-bold">+</button>
            </div>
            <button onClick={() => removeFromCart(item.product.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
              <Trash2 size={24} />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-12 bg-white p-8 rounded-3xl shadow-xl border border-gray-100">
        <div className="flex justify-between items-center mb-8">
          <span className="text-xl font-bold text-gray-500">Total</span>
          <span className="text-4xl font-black text-brand-violet">{total.toLocaleString()} Ar</span>
        </div>
        <button
          onClick={() => navigate('/checkout')}
          className="w-full bg-brand-gradient text-white py-5 rounded-2xl font-black text-xl hover:opacity-90 transition-all shadow-xl flex items-center justify-center gap-3"
        >
          Valider la commande <ChevronRight />
        </button>
      </div>
    </div>
  );
};

const CheckoutView = () => {
  const { cart, total, clearCart } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'info' | 'payment'>('info');
  const [form, setForm] = useState({ name: user?.displayName || '', phone: '', address: '', paymentProof: '' });

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.phone || !form.address) return toast.error("Veuillez remplir tous les champs");
    setStep('payment');
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const orderRef = doc(collection(db, 'orders'));
      await setDoc(orderRef, {
        customerUid: user?.uid || null,
        customerName: form.name,
        customerPhone: form.phone,
        customerAddress: form.address,
        items: cart.map(i => ({ productId: i.product.id, name: i.product.name, price: i.product.finalPrice, quantity: i.quantity })),
        totalAmount: total,
        status: 'paiement à vérifier',
        paymentProof: form.paymentProof,
        createdAt: new Date().toISOString()
      });
      clearCart();
      toast.success("Commande envoyée ! Nous vérifions votre paiement.");
      navigate('/');
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de la commande");
    } finally {
      setLoading(false);
    }
  };

  if (cart.length === 0) return <Navigate to="/" />;

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="bg-white p-8 rounded-[2rem] shadow-2xl border border-gray-100">
        <div className="flex items-center gap-4 mb-8">
          <div className={cn("w-10 h-10 rounded-full flex items-center justify-center font-black", step === 'info' ? "bg-violet-600 text-white" : "bg-green-100 text-green-600")}>
            {step === 'info' ? '1' : '✓'}
          </div>
          <div className="h-1 flex-1 bg-gray-100 rounded-full overflow-hidden">
            <div className={cn("h-full bg-violet-600 transition-all duration-500", step === 'payment' ? "w-full" : "w-0")} />
          </div>
          <div className={cn("w-10 h-10 rounded-full flex items-center justify-center font-black", step === 'payment' ? "bg-violet-600 text-white" : "bg-gray-100 text-gray-400")}>
            2
          </div>
        </div>

        {step === 'info' ? (
          <>
            <h1 className="text-3xl font-black mb-8">Informations de livraison</h1>
            <form onSubmit={handleNextStep} className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Nom complet</label>
                <input
                  type="text"
                  required
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 focus:bg-white rounded-xl px-4 py-4 outline-none transition-all text-lg"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Téléphone</label>
                <input
                  type="tel"
                  required
                  placeholder="034 XX XXX XX"
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 focus:bg-white rounded-xl px-4 py-4 outline-none transition-all text-lg"
                  value={form.phone}
                  onChange={e => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Adresse de livraison</label>
                <textarea
                  required
                  rows={3}
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 focus:bg-white rounded-xl px-4 py-4 outline-none transition-all text-lg"
                  value={form.address}
                  onChange={e => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="pt-6 border-t border-gray-100">
                <div className="flex justify-between items-center mb-6">
                  <span className="text-gray-500 font-bold">Total</span>
                  <span className="text-3xl font-black text-brand-violet">{total.toLocaleString()} Ar</span>
                </div>
                <button
                  className="w-full bg-brand-gradient text-white py-5 rounded-2xl font-black text-xl hover:opacity-90 transition-all shadow-xl"
                >
                  Passer au paiement
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="space-y-8">
            <h1 className="text-3xl font-black">Paiement Mobile Money</h1>
            
            <div className="bg-violet-50 p-6 rounded-3xl border-2 border-violet-100 space-y-4">
              <p className="text-gray-700 leading-relaxed">
                Pour valider votre commande, veuillez effectuer un transfert de <span className="font-black text-violet-700">{total.toLocaleString()} Ar</span> vers le numéro suivant :
              </p>
              
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-violet-200">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-500 text-sm font-bold uppercase">Numéro</span>
                  <span className="text-2xl font-black text-gray-900 tracking-tighter">038 78 677 07</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 text-sm font-bold uppercase">Nom</span>
                  <span className="text-lg font-bold text-gray-900">Jocelin Noel</span>
                </div>
              </div>

              <p className="text-xs text-violet-500 font-medium italic">
                * Une fois le transfert effectué, veuillez saisir la référence de la transaction ci-dessous.
              </p>
            </div>

            <div className="bg-red-50 p-4 rounded-2xl border border-red-100">
              <p className="text-xs text-red-600 font-bold leading-tight">
                ⚠️ ATTENTION : Toute fausse déclaration de paiement entraînera l'annulation immédiate de votre commande et pourra restreindre votre accès futur à la plateforme.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block text-sm font-bold text-gray-700 uppercase tracking-wider">Référence de transaction (Optionnel)</label>
              <input
                type="text"
                placeholder="Ex: Ref 123456789"
                className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 focus:bg-white rounded-xl px-4 py-4 outline-none transition-all text-lg"
                value={form.paymentProof}
                onChange={e => setForm({ ...form, paymentProof: e.target.value })}
              />
            </div>

            <label className="flex items-start gap-3 cursor-pointer group">
              <input 
                type="checkbox" 
                className="mt-1 w-5 h-5 rounded border-2 border-gray-300 text-violet-600 focus:ring-violet-500"
                required
              />
              <span className="text-sm text-gray-600 font-medium group-hover:text-gray-900 transition-colors">
                Je confirme avoir effectué le transfert de <span className="font-bold text-violet-600">{total.toLocaleString()} Ar</span> vers le numéro indiqué.
              </span>
            </label>

            <div className="flex gap-4 pt-6">
              <button
                onClick={() => setStep('info')}
                className="flex-1 bg-gray-100 text-gray-600 py-5 rounded-2xl font-black text-xl hover:bg-gray-200 transition-all"
              >
                Retour
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="flex-[2] bg-brand-gradient text-white py-5 rounded-2xl font-black text-xl hover:opacity-90 transition-all shadow-xl disabled:opacity-50"
              >
                {loading ? "Traitement..." : "J'ai payé"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Admin Dashboard ---

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAdmin, loading } = useContext(AuthContext);
  if (loading) return null;
  if (!isAdmin) return <Navigate to="/" />;
  return <>{children}</>;
};

const AdminDashboard = () => {
  const [view, setView] = useState<'products' | 'orders'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  useEffect(() => {
    const qp = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const qo = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubP = onSnapshot(qp, snap => setProducts(snap.docs.map(d => {
      const data = d.data();
      return { id: d.id, ...data, origin: data.origin || 'Chine' } as Product;
    })));
    const unsubO = onSnapshot(qo, snap => setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order))));
    return () => { unsubP(); unsubO(); };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-10">
        <h1 className="text-4xl font-black text-gray-900">Dashboard Admin</h1>
        <div className="flex bg-white p-1 rounded-2xl shadow-sm border border-gray-100">
          <button
            onClick={() => setView('products')}
            className={cn("px-6 py-2 rounded-xl font-bold transition-all", view === 'products' ? "bg-violet-600 text-white shadow-md" : "text-gray-500 hover:text-violet-600")}
          >
            Produits
          </button>
          <button
            onClick={() => setView('orders')}
            className={cn("px-6 py-2 rounded-xl font-bold transition-all flex items-center gap-2", view === 'orders' ? "bg-violet-600 text-white shadow-md" : "text-gray-500 hover:text-violet-600")}
          >
            Commandes
            {orders.filter(o => o.status === 'paiement à vérifier').length > 0 && (
              <span className="bg-orange-500 text-white text-[10px] px-2 py-0.5 rounded-full animate-bounce">
                {orders.filter(o => o.status === 'paiement à vérifier').length}
              </span>
            )}
          </button>
        </div>
      </div>

      {view === 'products' ? (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">Catalogue ({products.length})</h2>
            <button
              onClick={() => setIsAdding(true)}
              className="bg-violet-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-violet-700 transition-all shadow-lg"
            >
              <Plus size={20} /> Ajouter un produit
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map(p => (
              <div key={p.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex gap-4">
                <img src={p.imageUrl} className="w-20 h-20 rounded-xl object-cover" alt="" referrerPolicy="no-referrer" />
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold truncate">{p.name}</h3>
                  <p className="text-violet-600 font-black">{p.finalPrice.toLocaleString()} Ar</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-[10px] bg-gray-100 px-2 py-0.5 rounded-md font-bold text-gray-500">{p.category}</span>
                    <span className={cn(
                      "text-[10px] px-2 py-0.5 rounded-md font-bold",
                      p.origin === 'Chine' ? "bg-red-100 text-red-600" :
                      p.origin === 'Madagascar' ? "bg-green-100 text-green-600" :
                      "bg-blue-100 text-blue-600"
                    )}>
                      {p.origin}
                    </span>
                    {p.sourceUrl && (
                      <a 
                        href={p.sourceUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-[10px] text-blue-500 hover:underline flex items-center gap-1"
                      >
                        <ExternalLink size={10} /> Source
                      </a>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Marge: {p.margin.toLocaleString()} Ar</p>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => setEditingProduct(p)}
                    className="p-2 text-gray-400 hover:text-violet-600 transition-colors bg-gray-50 rounded-lg"
                    title="Modifier"
                  >
                    <Search size={18} />
                  </button>
                  <button
                    onClick={async () => {
                      if (window.confirm("Supprimer ce produit ?")) {
                        await deleteDoc(doc(db, 'products', p.id));
                        toast.success("Produit supprimé");
                      }
                    }}
                    className="p-2 text-gray-400 hover:text-red-500 transition-colors bg-gray-50 rounded-lg"
                    title="Supprimer"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">Commandes ({orders.length})</h2>
          <div className="space-y-4">
            {orders.map(o => (
              <div key={o.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-black text-lg">{o.customerName}</h3>
                    <p className="text-gray-500 text-sm">{o.customerPhone} • {o.customerAddress}</p>
                  </div>
                  <select
                    value={o.status}
                    onChange={async (e) => {
                      await updateDoc(doc(db, 'orders', o.id), { status: e.target.value });
                      toast.success("Statut mis à jour");
                    }}
                    className={cn(
                      "px-4 py-2 rounded-xl font-bold text-sm border-2 outline-none",
                      o.status === 'livré' ? "bg-green-50 border-green-200 text-green-700" : 
                      o.status === 'paiement à vérifier' ? "bg-orange-50 border-orange-200 text-orange-700 animate-pulse" :
                      o.status === 'paiement rejeté' ? "bg-red-50 border-red-200 text-red-700" :
                      "bg-violet-50 border-violet-200 text-violet-700"
                    )}
                  >
                    <option value="paiement à vérifier">Paiement à vérifier</option>
                    <option value="paiement rejeté">Paiement rejeté</option>
                    <option value="en attente">En attente (Confirmé)</option>
                    <option value="commandé en Chine">Commandé en Chine</option>
                    <option value="en livraison">En livraison</option>
                    <option value="livré">Livré</option>
                  </select>
                </div>
                {o.paymentProof && (
                  <div className="mb-4 p-3 bg-orange-50 border border-orange-100 rounded-xl text-sm">
                    <span className="font-bold text-orange-700">Preuve de paiement :</span> {o.paymentProof}
                  </div>
                )}
                
                {o.status === 'paiement à vérifier' && (
                  <div className="mb-4 flex gap-2">
                    <button
                      onClick={async () => {
                        await updateDoc(doc(db, 'orders', o.id), { status: 'en attente' });
                        toast.success("Paiement validé !");
                      }}
                      className="flex-1 bg-green-600 text-white py-2 rounded-xl font-bold text-sm hover:bg-green-700 transition-all"
                    >
                      Valider le paiement
                    </button>
                    <button
                      onClick={async () => {
                        if (confirm("Voulez-vous vraiment rejeter ce paiement ?")) {
                          await updateDoc(doc(db, 'orders', o.id), { status: 'paiement rejeté' });
                          toast.error("Paiement rejeté");
                        }
                      }}
                      className="flex-1 bg-red-100 text-red-600 py-2 rounded-xl font-bold text-sm hover:bg-red-200 transition-all"
                    >
                      Rejeter
                    </button>
                  </div>
                )}
                <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                  {o.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span>{item.quantity}x {item.name}</span>
                      <span className="font-bold">{(item.price * item.quantity).toLocaleString()} Ar</span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-gray-200 flex justify-between font-black text-lg">
                    <span>Total</span>
                    <span className="text-violet-600">{o.totalAmount.toLocaleString()} Ar</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      <AnimatePresence>
        {(isAdding || editingProduct) && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsAdding(false); setEditingProduct(null); }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
            >
              <div className="p-8">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-2xl font-black">{editingProduct ? 'Modifier le Produit' : 'Nouveau Produit'}</h2>
                  <button onClick={() => { setIsAdding(false); setEditingProduct(null); }} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                    <X size={24} />
                  </button>
                </div>
                <AddProductForm 
                  product={editingProduct || undefined} 
                  onSuccess={() => { setIsAdding(false); setEditingProduct(null); }} 
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AddProductForm = ({ onSuccess, product }: { onSuccess: () => void, product?: Product }) => {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    imageUrl: product?.imageUrl || '',
    images: product?.images || [] as string[],
    sourceUrl: product?.sourceUrl || '',
    category: product?.category || '📱 Électronique',
    origin: (product?.origin || 'Chine') as 'Chine' | 'Madagascar' | 'Europe',
    purchasePrice: product?.purchasePrice || 0,
    fees: product?.fees || 0,
    margin: product?.margin || 0
  });

  const handleAiFill = async () => {
    if (!aiInput && !form.sourceUrl) {
      toast.error("Veuillez coller du texte ou une URL pour l'IA");
      return;
    }

    setAiLoading(true);
    try {
      const ai = getGenAI();
      const input = aiInput || form.sourceUrl;
      const isUrl = input.startsWith('http');

      const response = await ai.models.generateContent({
        model: "gemini-flash-latest",
        contents: [{
          role: 'user',
          parts: [{
            text: `Tu es un expert en e-commerce. Analyse les données suivantes et extrait les informations du produit en JSON.
        
        ${isUrl ? `IMPORTANT: L'entrée est une URL (${input}). Utilise ton outil de recherche Google Search pour trouver les détails réels de ce produit sur le site marchand (nom, prix, description, catégorie).` : `Entrée: ${input}`}
        
        Règles de catégorie:
        - "📱 Électronique"
        - "👕 Mode & Vêtements"
        - "🏠 Maison & Déco"
        - "💄 Beauté & Soins"
        - "🧸 Jouets & Enfants"
        - "🚗 Accessoires Auto"
        - "📦 Autre"

        Format JSON attendu.`
          }]
        }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              category: { type: Type.STRING },
              purchasePrice: { type: Type.NUMBER }
            },
            required: ["name", "description", "category"]
          },
          tools: [{ googleSearch: {} }]
        }
      });

      if (!response.text) {
        throw new Error("L'IA n'a pas renvoyé de texte. Vérifiez si le contenu est bloqué ou si l'URL est accessible.");
      }

      const data = JSON.parse(response.text.trim());
      setForm(prev => ({
        ...prev,
        name: data.name || prev.name,
        description: data.description || prev.description,
        category: data.category || prev.category,
        purchasePrice: data.purchasePrice || prev.purchasePrice
      }));
      toast.success("Formulaire rempli par l'IA !");
    } catch (error: any) {
      console.error("Erreur IA:", error);
      const message = error?.message || "Erreur inconnue";
      toast.error(`L'IA n'a pas pu analyser ces données : ${message.substring(0, 100)}`);
    } finally {
      setAiLoading(false);
    }
  };

  const finalPrice = form.purchasePrice + form.fees + form.margin;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (product) {
        await updateDoc(doc(db, 'products', product.id), {
          ...form,
          finalPrice,
          updatedAt: new Date().toISOString()
        });
        toast.success("Produit mis à jour !");
      } else {
        await addDoc(collection(db, 'products'), {
          ...form,
          finalPrice,
          createdAt: new Date().toISOString()
        });
        toast.success("Produit ajouté !");
      }
      onSuccess();
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de l'enregistrement");
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Section */}
      <div className="bg-gradient-to-br from-violet-50 to-fuchsia-50 p-6 rounded-[2rem] border border-violet-100 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <div className="bg-violet-600 p-2 rounded-lg text-white">
            <Sparkles size={18} />
          </div>
          <h3 className="font-black text-violet-900">Assistant IA MadaMarket</h3>
        </div>
        <p className="text-sm text-violet-700 mb-4 font-medium">
          Collez ici la description ou les détails du produit (Alibaba, Taobao, etc.) pour remplir le formulaire automatiquement.
        </p>
        <textarea
          placeholder="Ex: iPhone 15 Pro Max, 256GB, Titane Naturel, Prix: 999$..."
          className="w-full bg-white/50 border-2 border-violet-100 focus:border-violet-500 rounded-2xl px-4 py-3 outline-none min-h-[100px] text-sm mb-3 transition-all"
          value={aiInput}
          onChange={e => setAiInput(e.target.value)}
        />
        <button
          type="button"
          onClick={handleAiFill}
          disabled={aiLoading}
          className="w-full bg-violet-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-violet-700 transition-all disabled:opacity-50 shadow-md"
        >
          {aiLoading ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
              >
                <Sparkles size={18} />
              </motion.div>
              Analyse en cours...
            </>
          ) : (
            <>
              <Sparkles size={18} />
              Remplir automatiquement avec l'IA
            </>
          )}
        </button>
      </div>

      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-100"></div></div>
        <div className="relative flex justify-center text-xs"><span className="px-4 bg-white text-gray-400 font-black uppercase tracking-widest">Ou remplissage manuel</span></div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Nom du produit</label>
          <input type="text" required className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">URL Image Principale</label>
          <input type="url" required className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none" value={form.imageUrl} onChange={e => setForm({ ...form, imageUrl: e.target.value })} />
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Images Additionnelles (URLs séparées par des virgules)</label>
          <textarea rows={2} placeholder="https://image1.jpg, https://image2.jpg..." className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none" value={form.images.join(', ')} onChange={e => setForm({ ...form, images: e.target.value.split(',').map(s => s.trim()).filter(s => s !== '') })} />
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">URL Source (Alibaba, Taobao, etc.)</label>
          <input type="url" placeholder="https://..." className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none" value={form.sourceUrl} onChange={e => setForm({ ...form, sourceUrl: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Catégorie</label>
          <select className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none font-bold" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
            <option>📱 Électronique</option>
            <option>👕 Mode & Vêtements</option>
            <option>🏠 Maison & Déco</option>
            <option>💄 Beauté & Soins</option>
            <option>🧸 Jouets & Enfants</option>
            <option>🚗 Accessoires Auto</option>
            <option>📦 Autre</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Provenance / Origine</label>
          <select className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none font-bold" value={form.origin} onChange={e => setForm({ ...form, origin: e.target.value as any })}>
            <option value="Chine">🇨🇳 Chine</option>
            <option value="Madagascar">🇲🇬 Madagascar Local</option>
            <option value="Europe">🇪🇺 Europe</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Prix Achat (Ar)</label>
          <input type="number" required className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none" value={form.purchasePrice} onChange={e => setForm({ ...form, purchasePrice: Number(e.target.value) })} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Frais (Ar)</label>
          <input type="number" required className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none" value={form.fees} onChange={e => setForm({ ...form, fees: Number(e.target.value) })} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Marge (Ar)</label>
          <input type="number" required className="w-full bg-gray-50 border-2 border-transparent focus:border-violet-500 rounded-xl px-4 py-3 outline-none" value={form.margin} onChange={e => setForm({ ...form, margin: Number(e.target.value) })} />
        </div>
      </div>
      <div className="bg-violet-50 p-4 rounded-2xl border border-violet-100 flex justify-between items-center mt-4">
        <span className="font-bold text-violet-700">Prix Final Client</span>
        <span className="text-2xl font-black text-violet-600">{finalPrice.toLocaleString()} Ar</span>
      </div>
      <button className="w-full bg-violet-600 text-white py-4 rounded-2xl font-black text-lg shadow-lg hover:bg-violet-700 transition-all mt-6">
        Enregistrer le produit
      </button>
    </form>
    </div>
  );
};

