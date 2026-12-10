import { Router } from "express";
import {
    AccessRefreshToken,
    changeCurrentPassword, 
    getCurrentUser, 
    getuserChannelProfile, 
    getWatchHistory, 
    loginUser, 
    logoutUser, 
    registerUser, 
    updateAccountDetails, 
    updateUserAvatar, 
    updateUserCoverImage
} from "../controllers/user.controllers.js";


import {upload} from "../middlewares/multer.middleware.js"
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router()

router.route("/register").post(
    upload.fields([
        {
            name: "avatar",   //frontend me bhi same name rahega
            maxCount: 1
        },
        {
            name: "coverImage",
            maxCount: 1
        }
    ]),
    registerUser
)

router.route("/login").post(loginUser)

//secured routes
router.route("/logout").post(verifyJWT, logoutUser)
router.route("/refresh-token").post(AccessRefreshToken)
router.route("/change-password").post(verifyJWT,changeCurrentPassword)
router.router("/current-user").get(verifyJWT,getCurrentUser)
router.route("/update-detail").patch(verifyJWT,updateAccountDetails)
router.route("/avatar").patch(verifyJWT,upload.single("avatar"), updateUserAvatar)
router.route("/cover-image").patch(verifyJWT,upload.single("/coverImage"), updateUserCoverImage)
router.route("/c/:username").get(verifyJWT,getuserChannelProfile)
router.route("/history").get(verifyJWT,getWatchHistory)

export default router