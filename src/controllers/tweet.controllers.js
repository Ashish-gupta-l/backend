import { isValidObjectId } from "mongoose";
import { Tweet } from "../models/tweet.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const createTweet = asyncHandler(async(req,res)=>{
    //TODO: create tweet
    const {content} = req.body

    if(!content){
        throw new ApiError(402,"Content is missing")
    }

    const tweet = await Tweet.create({
            content,
            owner: req.user._id
        })

    if(!tweet){
        throw new ApiError(500,"failed from server while creating tweet")
    }

    return res.status(200)
    .json(new ApiResponse(200,tweet,"Tweet created successfully"))
})

const getUserTweet = asyncHandler(async (req,res)=>{

    const {userId} = req.params

    if(!isValidObjectId(userId)){
        throw new ApiError(402,"invalid user id")
    }

    const tweet = await Tweet.find({ owner: userId })

    if(!tweet){
        throw new ApiError(402,"tweet not found")
    }

    return res.status(200)
    .json(new ApiResponse(200,tweet,"Tweet fetched successfully"))

})

const updateTweet = asyncHandler(async(req,res)=>{

    const {content} = req.body
    if(!content){
        throw new ApiError(402,"content is missing")
    }

    const {tweetId} = req.params
    if(!isValidObjectId(tweetId)){
        throw new ApiError(402,"invalid tweet id")
    }

    const tweet = await Tweet.findById(tweetId)

    if(!tweet) {
        throw new ApiError(402,"tweet not found")
    }

    if(tweet.owner.toString() != req.user._id.toString()){
        throw new ApiError(404,"you cannot undate, you are unauthorized")
    }

    const updatedTweet = await Tweet.findByIdAndUpdate(
        tweetId,
        {
            $set:{
                content
            }
        },
        {
            new: true
        }
    )

    if(!updatedTweet){
        throw new ApiError(500,"error while updating tweet")
    }

    return res.status(200)
    .json(new ApiResponse(200,updatedTweet,"tweet update Successfully"))
})

const deleteTweet = asyncHandler(async(req,res)=>{
    const {tweetId} = req.params
    if(!isValidObjectId(tweetId)){
        throw new ApiError(402,"invalid tweet id")
    }

    const tweet = await Tweet.findById(tweetId)

    if(!tweet) {
        throw new ApiError(402,"tweet not found")
    }

    if(tweet.owner.toString() != req.user._id.toString()){
        throw new ApiError(404,"you cannot undate, you are unauthorized")
    }

    const deletedTweet = await Tweet.findByIdAndDelete(tweetId)

    if(!deletedTweet){
        throw new ApiError(500,"error while deleting")
    }

    return res.status(200)
    .json(new ApiResponse(200,{},"tweet deleted successfully"))
})

export {
    createTweet,
    getUserTweet,
    updateTweet,
    deleteTweet
}