export interface Product {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  images?: string[]; // Multiple images support
  sourceUrl?: string;
  purchasePrice: number;
  fees: number;
  margin: number;
  finalPrice: number;
  category: string;
  origin: 'Chine' | 'Madagascar' | 'Europe';
  createdAt: any;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  customerUid?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  totalAmount: number;
  status: 'en attente de paiement' | 'paiement à vérifier' | 'paiement rejeté' | 'en attente' | 'commandé en Chine' | 'en livraison' | 'livré';
  paymentProof?: string; // Optional: can be a transaction ID or note
  createdAt: any;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
  createdAt: any;
}
