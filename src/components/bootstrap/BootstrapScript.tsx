"use client";

import { useEffect } from "react";

export default function BootstrapScript() {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "bootstrap/dist/js/bootstrap.bundle.min.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  return null;
}