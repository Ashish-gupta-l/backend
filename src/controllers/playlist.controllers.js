import mongoose, { isValidObjectId } from "mongoose"
import { Playlist } from "../models/playlist.models.js"
import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

//req.user yeh middleware ke through aata hai isko import karne ki jarurat bhi nhi hoti

const createPlaylist = asyncHandler(async (req, res) => {
    const {name, description} = req.body
    //TODO: create playlist

    if(!name || !description){
        throw new ApiError(400,"name and description are required")
    }

    const exist = await Playlist.findOne({
        name,
        owner: req.user._id
    })

    if(exist){
        throw new ApiError(400,"This playlist Already exist")
    }

    const playlist = await Playlist.create({
        name,
        description,
        owner: req.user._id
    })

    if(!playlist){
        throw new ApiError(500,"Error while creating playlist")
    }

    return res.status(200)
    .json(new ApiResponse(200,playlist,"playlist created successfully"))
})

const getUserPlaylists = asyncHandler(async (req, res) => {
    const {userId} = req.params
    //TODO: get user playlists

    if(!isValidObjectId(userId)){
        throw new ApiError(400,"Invalid user Id")
    }

    const playlists = await Playlist.aggregate([
        {
            $match: {
                owner: new mongoose.Types.ObjectId(userId)
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "videos",
                foreignField: "_id",
                as: "videos",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "userDetail",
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
                                $first: "$userDetail"
                            }
                        }
                    },
                    {
                        $project: {
                            thumbnail: 1,
                            title: 1,
                            description: 1,
                            owner: 1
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
                createdBy: {
                    $first: "$createdBy"
                }
            }
        },
        {
            $project:{
                videos: 1,
                createdBy: 1,
                name: 1,
                description: 1
            }
        }
    ])

    if(playlists.length === 0){
        throw new ApiError(400,"playlist not found")
    }

    return res.status(200)
    .json(new ApiResponse(200,playlists,"Playlists fetched"))
})

const getPlaylistById = asyncHandler(async (req, res) => {
    const {playlistId} = req.params
    //TODO: get playlist by id
    if(!isValidObjectId(playlistId)){
        throw new ApiError(400,"invalid playlist id")
    }

    const playlist = await Playlist.findById(playlistId);

    if(!playlist){
        throw new ApiError(404,"playlist does not exist");
    }

    const listOfPlatlist = await Playlist.aggregate([
        {
            $match: mongoose.Types.ObjectId(playlistId)
        },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "createdBy",
                pipeline:[
                    {
                        $project: {
                            username: 1,
                            avatar: 1,
                            fullname: 1
                        }
                    },
                ]
            }
        },
        {
            $addFields: {
                createdBy: {
                    $first: "$createdBy"
                }
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "videos",
                foreignField: "_id",
                as: "videos",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [
                                {
                                    $project:{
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
                            thumbnail: 1,
                            title: 1,
                            duration: 1,
                            views: 1,
                            owner: 1,
                        }
                    }
                ]
            }
        },
        {
            $project: {
                videos: 1,
                description: 1,
                createdBy: 1,
                owner: 1
            }
        }
    ])

    if(!listOfPlatlist){
        throw new ApiError(400, "playlist does not fetched")
    }

    return res.status(200)
    .json(new ApiResponse(200,listOfPlatlist,"playlist is fetched by playlist id"))
})

const addVideoToPlaylist = asyncHandler(async (req, res) => {
    const {playlistId, videoId} = req.params

    if(!playlistId || !videoId){
        throw new ApiError(402,"playlistId & videoId are required")
    }

    if(!isValidObjectId(playlistId) || !isValidObjectId(videoId)){
        throw new ApiError(404,"invalid playlist id and video id")
    }

    const playlist = await Playlist.findById(playlistId)

    if(!playlist) {
        throw new ApiError(400,"playlist not found")
    }
    if(playlist.owner.toString() != req.user._id){
        throw new ApiError(401, "not eligible to add video in this playlist")
    }

    const existVideo = playlist.videos.some((video)=> video.toString() === videoId)

    if(existVideo === true){
        throw new ApiError(400,"video already exist");
    }

    const addVideo = await Playlist.findByIdAndUpdate(
        playlistId,
        {
            $set: {
                videos: [...playlist.video, videoId]
            }
        },
        {
            new: true
        }
    )

    if(!addVideo){
        throw new ApiError(500,"failed to upload due to server fault")
    }

    return res.status(200)
    .json(new ApiResponse(200, addVideo, "video added to playlist"))
})

const removeVideoToPlaylist = asyncHandler(async (req,res) => {
    const {playlistId, videoId} = req.params

    if(!playlistId || !videoId){
        throw new ApiError(402,"playlistId & videoId are required")
    }

    if(!isValidObjectId(playlistId) || !isValidObjectId(videoId)){
        throw new ApiError(404,"invalid playlist id and video id")
    }

    const playlist = await Playlist.findById(playlistId)

    if(!playlist) {
        throw new ApiError(400,"playlist not found")
    }
    if(playlist.owner.toString() != req.user._id){
        throw new ApiError(401, "not eligible to add video in this playlist")
    }

    const existVideo = playlist.videos.some((video)=> video.toString() === videoId)

    if(existVideo === false){
        throw new ApiError(400,"video does not exist");
    }

    const modifyVideo = playlist.videos.filter((video)=> video.toString() != videoId)

    const removeVideo = await Playlist.findByIdAndUpdate(
        playlistId,
        {
            $set:{
                videos: modifyVideo
            }
        },
        {
            new: true
        }
    )

    if(!removeVideo) {
        throw new ApiError(500,"server side error while removing video from playlist")
    }

    return res.status(200)
    .json(new ApiResponse(200,removeVideo,"video remove successfully from playlist"))

})

const deletePlaylist = asyncHandler(async (req, res) => {
    const {playlistId} = req.params
    // TODO: delete playlist
    if(!playlistId){
        throw new ApiError(400,"playlist id is required")
    }
    if(!isValidObjectId(playlistId)){
        throw new ApiError(400,"invalid playlist id")
    }

    const playlist = await Playlist.findById(playlistId);
    if(!playlist){
        throw new ApiError(404,"playlist not found")
    }
    if(playlist.owner.toString()!=req.user._id){
        throw new ApiError(401,"you are unauthorized")
    }

    const deletePlaylist = await Playlist.findByIdAndDelete(playlist._id)

    if(!deletePlaylist){
        throw new ApiError(500,"error while deleting playlist")
    }

    return res.status(200)
    .json(new ApiResponse(200,{},"playlist deleted successfully"))
})

const updatePlaylist = asyncHandler(async (req, res) => {
    const {playlistId} = req.params
    const {name, description} = req.body
    //TODO: update playlist
    if(!playlistId){
        throw new ApiError(400,"playlist id is required");
    }
    if(!isValidObjectId(playlistId)){
        throw new ApiError(400,"invalid playlist id")
    }

    if(!name || !description){
        throw new ApiError(400,"all fields are required")
    }

    const playlist = await Playlist.findById(playlistId)

    if(!playlist){
        throw new ApiError(400,"playlist not found")
    }

    if(playlist.owner.toString()!==req.user._id){
        throw new ApiError("you can not update playlist")
    }

    const update = await Playlist.findByIdAndUpdate(
        playlistId,
        {
            $set:{
                name,
                description
            }
        },
        {
            new: true
        }
    )

    if(!update){
        throw new ApiError(500,"error while updating playlist")
    }

    return res.status(200)
    .json(new ApiResponse(200,update,"playlist update successfully"))

})

export{
    createPlaylist,
    getUserPlaylists,
    getPlaylistById,
    addVideoToPlaylist,
    removeVideoToPlaylist,
    deletePlaylist,
    updatePlaylist
}