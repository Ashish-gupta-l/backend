import mongoose, { isValidObjectId } from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { Like } from "../models/like.models.js"
import { ApiResponse } from "../utils/ApiResponse.js";



const toggleVideoLike = asyncHandler(async (req, res) => {
    const { videoId } = req.params

    if (!isValidObjectId(videoId)) {
        throw new ApiError(402, "invalid video id")
    }

    const videoLike = await Like.findOne({   //check karega ki video like hai 
        video: videoId,
        likeBy: req.user._id
    })

    if (!videoLike) {  //agar video like nhi hai 
        const likedvideo = await Like.create(
            {
                video: videoId,
                likeBy: req.user._id
            }
        )

        if (!likedvideo) {
            throw new ApiError(500, "something went wrong while liking video")
        }

        return res.status(200)
            .json(new ApiResponse(200, likedvideo, "video like successfully"))

    }

    const dislikedVideo = await Like.findByIdAndDelete(videoLike._id)

    if (!dislikedVideo) {
        throw new ApiError(500, "something went wrong while disliking video")
    }


    return res.status(200)
        .json(new ApiResponse(200, dislikedVideo, "video dislike successfully"))

})

const toggleCommentLike = asyncHandler(async (req, res) => {
    const { commentId } = req.params
    if (!isValidObjectId(commentId)) {
        throw new ApiError(400, "invalid comment id")
    }

    const commentLike = await Like.findOne({
        comment: commentId,
        likedBy: req.user._id
    })

    if (!commentLike) {
        const like = await Like.create({
            comment: commentId,
            likedBy: req.user._id
        })

        if (!like) {
            throw new ApiError(500, "Error while liking")
        }

        return res.status(200)
            .json(new ApiResponse(200, like, "like successful on comment"))
    }

    const dislike = await Like.findByIdAndDelete(commentLike._id);

    if (!dislike) {
        throw new ApiError(500, "Error while disliking comment")
    }

    return res.status(200)
        .json(new ApiResponse(200, {}, "dislike comment"))
})


const toggleTweetLike = asyncHandler(async (req, res) => {
    const { tweetId } = req.params
    //TODO: toggle like on tweet
    if (!isValidObjectId(tweetId)) {
        throw new ApiError(400, "invalid tweet id")
    }

    const tweetLike = await Like.findOne({
        tweet: tweetId,
        likedBy: req.user._id
    })

    if (!tweetLike) {
        const like = await Like.create({
            tweet: tweetId,
            likedBy: req.user._id
        })

        if (!like) {
            throw new ApiError(500, "Error while liking")
        }

        return res.status(200)
            .json(new ApiResponse(200, like, "like successful on tweet"))
    }

    const dislike = await Like.findByIdAndDelete(tweetLike._id);

    if (!dislike) {
        throw new ApiError(500, "Error while disliking tweet")
    }

    return res.status(200)
        .json(new ApiResponse(200, {}, "dislike tweet"))
}
)


const getLikedVideos = asyncHandler(async (req, res) => {
    //TODO: get all liked videos
    const videos = await Like.aggregate([
        {
            $match: {
                likedBy: new mongoose.Types.ObjectId(req.user._id),
                video: { $exists: true, $ne: null }  // $ne= not equal rehna chahiye
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "video",
                foreignField: "_id",
                as: "allVideo",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [
                                {
                                    $project: {
                                        fullname: 1,
                                        username: 1,
                                        avatar: 1
                                    }
                                }
                            ]

                        }
                    },
                    {
                        $addFields: {
                            owner: {
                                $first: "$owner"
                            }
                        }
                    },
                    {
                        $project: {
                            videoFile: 1,
                            thumbnail: 1,
                            title: 1,
                            description: 1,
                            views: 1,
                            owner: 1,
                            duration: 1
                        }
                    }
                ]
            }
        },
        {
            $unwind: "$allVideo"
        },
        {
            $project: {
                video: "$allVideo",
                likedBy: 1
            }
        }
    ])

    return res.status(200)
    .json(new ApiResponse(200,videos,"all video fetched successfully"))
})

export {
    toggleVideoLike,
    toggleCommentLike,
    toggleTweetLike,
    getLikedVideos
}