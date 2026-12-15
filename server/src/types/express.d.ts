declare global {
  namespace Express {
    interface Request {
      anonId?: string;
      userId?: string;
      ownerId: string;
      userRole?: 'user' | 'counsellor' | 'admin';
      requestId?: string;
      /** The account has a PIN, so its data needs a recent unlock. */
      pinProtected?: boolean;
      /** A valid unlock cookie for this account came with the request. */
      unlocked?: boolean;
    }
  }
}

export {};
