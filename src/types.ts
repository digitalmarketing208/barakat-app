import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParams = {
  Home: undefined;
  Shop: { query?: string; categoryId?: string; shapeIds?: string[]; title?: string; collection?: string; /** 2.6.0 home tiles: preset gender ('men' | 'women') and price band id. */ gender?: string; price?: string } | undefined;
  More: undefined;
};

export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams>;
  Product: { handle: string };
  /** Virtual frame try-on (a tab until 2.5; a full-screen route from 2.6.0). */
  TryOn: { handle?: string; variant?: string } | undefined;
  Branches: undefined;
  Cart: undefined;
  Wishlist: undefined;
  Finder: undefined;
  Prescription: undefined;
  Rewards: undefined;
  Plans: undefined;
  ReceiptScan: undefined;
  SignIn: undefined;
  Account: undefined;
  /** design-c (2.7): account detail pages (orders, addresses, saved prescriptions, settings, reminders). */
  Me: { page: 'orders' | 'addresses' | 'prescriptions' | 'settings' | 'reminders' };
  DeleteAccount: undefined;
  Booking: { branch?: string } | undefined;
  LensGuide: undefined;
  InsuranceGuide: undefined;
  Adman: undefined;
  SizeFinder: undefined;
  Game: undefined;
  LensGame: undefined;
  Spin: undefined;
  Support: { order?: string; product?: string } | undefined;
  OrderTrack: { order?: string } | undefined;
  Insurance: { branch?: string } | undefined;
  RateUs: { branch?: string } | undefined;
  Legal: { doc: 'privacy' | 'terms' | 'spin-terms' | 'rewards-terms' } | undefined;
  TryOnTest: undefined;
  LensTryOn: { handle: string };
  /** Try it in branch (2.5.0): optional product from the product page. */
  TryInBranch: { handle?: string } | undefined;
  /** In-app Barakat assistant (2.5.0). */
  Assistant: { topic?: 'stock' | 'handover'; handle?: string } | undefined;
  /** Search by photo (2.5.0, flag photoSearch). */
  PhotoSearch: undefined;
};
