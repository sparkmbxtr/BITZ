import { createRoot } from "react-dom/client";
import ChromatinMachineLab from "./lab";
import "./lab.css";

const mount = document.getElementById("chromatin-lab");
if (mount) createRoot(mount).render(<ChromatinMachineLab />);
