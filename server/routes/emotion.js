import express from "express";
import multer from "multer";
import auth from "../middleware/auth.js";
import { saveEmotion } from "../controllers/emotionController.js";
import { predictEmotion } from "../controllers/emotionController.js";
import { saveReport, getReports ,getTrends} from "../controllers/emotionController.js";


const router = express.Router();
const upload = multer();

router.post("/predict", auth, upload.single("frame"), predictEmotion);
router.post("/save", auth, saveEmotion);
router.post("/report", auth, saveReport);
router.get("/reports", auth, getReports);
router.get("/trends", auth, getTrends);
export default router;