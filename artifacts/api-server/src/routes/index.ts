import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import botsRouter from "./bots";
import configRouter from "./config";
import animeRouter from "./anime";
import viewerRouter from "./viewer";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(botsRouter);
router.use(configRouter);
router.use(animeRouter);
router.use(viewerRouter);

export default router;
