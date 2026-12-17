import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { createPlaylist, getUserPlaylists } from "../controllers/playlist.controllers.js";

const router=Router()

router.use(verifyJWT)

router.route("/").post(createPlaylist)
router.route("/:userId").get(getUserPlaylists)


export default router