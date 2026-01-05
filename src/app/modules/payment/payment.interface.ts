export interface ICreatePaymentIntentRequest {
  planId: string;
}

export interface ICreatePaymentIntentResponse {
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
  credits: number;
}

export interface IPaymentFilters {
  status?: string;
  fromDate?: Date;
  toDate?: Date;
}