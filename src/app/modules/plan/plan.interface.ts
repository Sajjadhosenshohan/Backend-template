export interface ICreatePlanRequest {
  name: string;
  description?: string;
  price: number;          // USD amount
  credits: number;        // How many credits this pack grants
  features?: string[];
}

export interface IUpdatePlanRequest {
  name?: string;
  description?: string;
  price?: number;
  credits?: number;
  isActive?: boolean;
  features?: string[];
}

// Add this new interface for responses (optional, but useful)
export interface IPlanResponse {
  id: string;
  name: string;
  description?: string;
  price: number;
  credits: number;
  pricePerCredit?: number;  // Automatically calculated
  stripePriceId: string;
  stripeProductId: string;
  features?: any;
  isActive: boolean;
  
}