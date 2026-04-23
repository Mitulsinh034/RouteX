import { createRoot } from "react-dom/client";
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";
import "leaflet/dist/leaflet.css";

setBaseUrl("/api");
setAuthTokenGetter(() => localStorage.getItem("routex_token"));

createRoot(document.getElementById("root")!).render(<App />);
