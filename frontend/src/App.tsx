import "./App.css";
import { Route, Routes } from "react-router";
import NotFound from "./NotFound";
import Home from "./Home";
import Upload from "./Upload";
function App() {
  return (
    <>
      {/* Route Definitions */}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/upload" element={<Upload />} />

        {/* Catch-all 404 Route */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

export default App;
