import mongoose, { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.models.js";
import { Comment } from "../models/comment.models.js";

//Aggreagtion Pipeline = A sequence of operations that MongoDb performs on documents
//$match - find comment belonging to this video
//$addFields = extract the first user object
//$unwind = convert the user array into object


//$lookup     from: Collection to search (kaunse models me)(models ka naam mongodb me kya hoga)
//            localfield: field in the current collection
//            foreignField: field in the other collection
//lookup return an array , but we want object that why we use $addfield ke andar $first joo object deta hai

// so main qn is if we use $first so why we use $unwind because it destructur array

const getVideoComment = asyncHandler(async(req,res)=>{
    //TODO: get all comments on video
    const {videoId} = req.params
    const {page=1, limit=10} = req.query

    const video = await Video.findById(videoId)

    if(!video){
        throw new ApiError(402,"Video not found");
    }

    const options = {
        page,
        limit,
    }

    const comment = await Comment.aggregate([
        {
            $match: {
                video: new mongoose.Types.ObjectId(videoId)
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "createdBy",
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
                $first: "$createdBy",  
            }
        },
        {
            $unwind: "$createdBy"
        },
        {
            $project: {
                content: 1,
                createdBy: 1,
            }
        },
        {
            $skip: (page-1)* limit
        },
        {
            $limit: parseInt(limit)
        }
    ])

    return res.status(200)
    .json(new ApiResponse(200,comment,"All comment are fetched"))

})

const addComment = asyncHandler(async(req,res)=>{
    //TODO: add a comment
    const {videoId} = req.params
    const {content} = req.body

    if(!videoId){
        throw new ApiError(402,"video id is required")
    }

    if(!content){
        throw new ApiError(402,"comment content is missing")
    }

    if(!isValidObjectId(videoId)){
        throw new ApiError(402,"video id does not fetched")
    }

    const video = await Video.findById(videoId)

    if(!video){
        throw new ApiError(402,"video not found")
    }

    const comment = Comment.create({
        content,
        video: videoId,
        owner: user,   //owner: req.user._id
    })

    if(!comment){
        throw new ApiError(500,"Error while saving comment")
    }

    return res.status(200)
    .json(new ApiResponse(200, comment, "comment added successfully"))
})

const updateComment = asyncHandler(async(req,res)=>{
    //TODO: update a comment

    const{commentId} = req.params
    const {content} = req.body

    const oldComment = await Comment.findById(commentId)

    if(!oldComment){
        throw new ApiError(402,"Comment not found")
    }

    if(oldComment.owner.toString() != req.user._id.toString()){
        throw new ApiError(404,"You are not allow to update this comment")
    }

    if(!content){
        throw new ApiError(402,"comment are missing")
    }


    const updateComment = await Comment.findByIdAndUpdate(
        commentId,
        {
            $set: {
                content
            }
        },
        {
            new: true
        }
    )

    console.log(updateComment);
    

    if(!updateComment){
        throw new ApiError(500,"comment not update")
    }

    return res.status(200)
    .json(new ApiResponse(200,updateComment,"comment update successfully"))

})

const deleteComment = asyncHandler(async(req,res)=>{
    //TODO: delete a comment

    const{commentId} = req.params
    
    const oldComment = await Comment.findById(commentId)

    if(!oldComment){
        throw new ApiError(402,"Comment not found")
    }

    if(oldComment.owner.toString() != req.user._id.toString()){
        throw new ApiError(404,"You are not allow to delete this comment")
    }

    const deleteComment = await Comment.findByIdAndUpdate(commentId)

    if(!deleteComment){
        throw new ApiError(500,"error from server while deleting comment")
    }

    return res.status(200)
    .json(new ApiResponse(200,deleteComment,"comment delete successfully"))
})

export {
    getVideoComment,
    addComment,
    updateComment,
    deleteComment
}