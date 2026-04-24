import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import shipmentsRouter from "./shipments";
import routesRouter from "./routes";
import alertsRouter from "./alerts";
import analyticsRouter from "./analytics";
import simulationRouter from "./simulation";
import vehiclesRouter from "./vehicles";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(shipmentsRouter);
router.use(routesRouter);
router.use(alertsRouter);
router.use(analyticsRouter);
router.use(simulationRouter);
router.use(vehiclesRouter);
router.use(adminRouter);

export default router;
