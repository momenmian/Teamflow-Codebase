import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import membersRouter from "./members";
import teamsRouter from "./teams";
import projectsRouter from "./projects";
import tasksRouter from "./tasks";
import dashboardRouter from "./dashboard";
import activityRouter from "./activity";
import notificationsRouter from "./notifications";
import searchRouter from "./search";
import settingsRouter from "./settings";
import exportRouter from "./export";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(membersRouter);
router.use(teamsRouter);
router.use(projectsRouter);
router.use(tasksRouter);
router.use(dashboardRouter);
router.use(activityRouter);
router.use(notificationsRouter);
router.use(searchRouter);
router.use(settingsRouter);
router.use(exportRouter);

export default router;
