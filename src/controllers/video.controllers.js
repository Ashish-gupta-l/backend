import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError} from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {Video} from "../models/video.models.js"
import {User} from "../models/user.models.js"
import { deleteOnCloudinary, uploadOnCloudinary } from "../utils/cloudinary.js";
import mongoose, { isValidObjectId } from "mongoose";

const getAllVideos = asyncHandler(async(req,res)=>{
    const { page = 1, limit = 10, query=" ", sortBy, sortType, userId } = req.query
    //TODO: get all videos based on query, sort, pagination

    const videos = await Video.aggregate([
        {
            $match: {
                $or:[
                    {
                        title: {
                            $regex: query, $options: "i" //"i" match strickly check nhi karega
                        }
                    },
                    {
                        description: {
                            $regex: query, $options: "i"
                        }
                    }
                ]
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "createdBy"
            }
        },
        {
            $unwind: "$createdBy"
        },
        {
            $project: {
                videoFile: 1,
                thumbnail: 1,
                title: 1,
                description: 1,
                createdBy :{
                    username: 1,
                    fullname: 1,
                    avatar: 1
                }
            }
        },
        {
            $sort: {
                [sortBy] : sortType === 'asc' ? 1 : -1
            }
        },
        {
            $skip: (page-1)*limit
        },
        {
            $limit: parseInt(limit)
        }
    ])

    return res.status(200)
    .json(new ApiResponse(200,videos,"All video fetch sccessfully"))
    
})


const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description} = req.body
    // TODO: get video, upload to cloudinary, create video

    // 1. Get title and description from req.body.
    // 2. Get video file and thumbnail from req.files (assuming your upload middleware handles them).
    // 3. Upload those files to Cloudinary.
    // 4. Create a new document in MongoDB using Video.create().
    // 5. Associate the video with the logged-in user.

    if(!title || !description) {
        throw new ApiError(401, "title and description are required")
    }

    const videoFilePath = req.files?.videoFile?.[0]?.path;
    const thumbnailPath = req.files?.thumbnail?.[0]?.path;

    if(!videoFilePath || !thumbnailPath){
        throw new ApiError(402,"video & thumbnail are reqired")
    }

    const videoFile = await uploadOnCloudinary(videoFilePath);
    const thumbnail = await uploadOnCloudinary(thumbnailPath);

    if(!videoFile || !thumbnail){
        throw new ApiError(402, "Video & thumbnail are not uploaded on cloudinary")
    }

    console.log(videoFile)
    const video = await Video.create({
        videoFile: videoFile.url,
        thumbnail: thumbnail.url,
        title,
        description,
        owner: req.user._id,
        duration: videoFile.duration

    })

    const createdVideo = await Video.findById(video._id)

    if(!createdVideo){
        throw new ApiError(500,"Something went wrong while uploading video")
    }

    return res
    .status(200)
    .json(new ApiResponse(200,createdVideo,"Video uploaded successfully"))
})

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    //TODO: get video by id
    
    if(!videoId?.trim()){
        throw new ApiError(400,"videoId is required")
    }

    if(!mongoose.isValidObjectId(videoId)){
        throw new ApiError(404,"invalid video id")
    }

    const video = await Video.findById(videoId)

    if(!video){
        throw new ApiError(404,"video is not found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200,video,"video search successfully"))
})

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    // console.log(videoId);
    
    //TODO: update video details like title, description, thumbnail

    const{title , description} = req.body

    if(!videoId?.trim()){
        throw new ApiError(400,"videoId is required")
    }

    if(!mongoose.isValidObjectId(videoId)){
        throw new ApiError(404,"invalid video id")
    }

    const owner = await Video.findOne({
        _id: videoId,
        owner: req.user._id
    })

    if(!owner){
        throw new ApiError(404,"video not found | You are not authorized")
    }

    const thumbnailPath = req.file?.path

    if(!thumbnailPath){
        throw new ApiError(400,"thumbnail are missing")
    }

    const thumbnail = await uploadOnCloudinary(thumbnailPath)

    if(!thumbnail){
        throw new ApiError(404,"thumbnail uploading error")
    }

    const video = await Video.findByIdAndUpdate(
        videoId,
        {
            $set: {
                title,
                description,
                thumbnail: thumbnail.url
            }
        },
        {
            new: true
        }
    )
    
    const oldThumbnail = await deleteOnCloudinary(owner.thumbnail)
    // console.log("Old thumbnail:", oldThumbnail);
    if(!oldThumbnail){
        throw new ApiError(500,"failed to delete old thumbnail")
    }

    return res.status(200)
    .json(new ApiResponse(200,video,"Update Successfully"))
})

const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    //TODO: delete video

    if(!isValidObjectId(videoId)){
        throw new ApiError(404, "video not found")
    }

    const video = await Video.findOne({
        _id: videoId,
        owner: req.user._id
    })

    if(!video){
        throw new ApiError(401,"you cannot delete this file")
    }
    // console.log(video.videoFile);
    
    const deletedFile = await deleteOnCloudinary(video.videoFile,"video")
    // console.log(video);
    
    // console.log(deletedFile);
    
    if(deletedFile.result!="ok"){
        throw new ApiError(404, "failed to delete videofile")
    }
    
    const deletedthumbnail = await deleteOnCloudinary(video.thumbnail,"image")

    if(deletedthumbnail.result!="ok"){
        throw new ApiError(404, "failed to delete thumbnail")
    }

    const deletedVideo = await Video.findByIdAndDelete(videoId)

    if(!deletedVideo){
        throw new ApiError(404, "failed to delete video")
    }

    return res.status(200)
    .json(new ApiResponse(200,{},"file deleted Successfully"))
})

const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params

    if(!isValidObjectId(videoId)){
        throw new ApiError(404,"video is required")
    }

    const video = await Video.findById(videoId)

    if(!video){
        throw new ApiError(404,"video not found")
    }
    // console.log(video.owner);
    // console.log(req.user._id);
    
    if(video.owner.toString() != req.user._id.toString()){
        throw new ApiError(404, "you are not authorized")
    }

    const modifyPublish = await Video.findByIdAndUpdate(
        videoId,
        {
            $set: {
                isPublished: !video.isPublished
            }
        },
        {
            new: true
        }
    )

    return res.status(200)
    .json(new ApiResponse(200,modifyPublish,"toggle successfully"))

})


export {
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus,
    getAllVideos
}