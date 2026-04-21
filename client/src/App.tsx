import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { SyncProvider } from "./contexts/SyncContext";
import Home from "./pages/Home";
import Products from "./pages/Products";
import Instagram from "./pages/Instagram";
import BlingCallback from "./pages/BlingCallback";
import FacebookAds from "./pages/FacebookAds";
import ROI from "./pages/ROI";
import BlingDashboard from "./pages/BlingDashboard";
import Exchanges from "./pages/Exchanges";
import Chat from "./pages/Chat";
import MarketIntelligence from "./pages/MarketIntelligence";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/produtos" component={Products} />
      <Route path="/instagram" component={Instagram} />
      <Route path="/facebook-ads" component={FacebookAds} />
      <Route path="/roi" component={ROI} />
      <Route path="/bling" component={BlingDashboard} />
      <Route path="/trocas" component={Exchanges} />
      <Route path="/chat" component={Chat} />
      <Route path="/market-intelligence" component={MarketIntelligence} />
      <Route path="/bling-callback" component={BlingCallback} />
      <Route path="/404" component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="dark"
        // switchable
      >
        <SyncProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </SyncProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
