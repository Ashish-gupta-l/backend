import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { addVideoToPlaylist, createPlaylist, deletePlaylist, getPlaylistById, getUserPlaylists, removeVideoToPlaylist, updatePlaylist } from "../controllers/playlist.controllers.js";

const router=Router()

router.use(verifyJWT)

router.route("/").post(createPlaylist)
router.route("/user/:userId").get(getUserPlaylists)
router.route("/:playlistId").get(getPlaylistById).delete(deletePlaylist).patch(updatePlaylist)

router.route("/add/:playlistId/:userId").patch(addVideoToPlaylist)
router.route("/remove/:playlistId/:userId").patch(removeVideoToPlaylist)


export default router