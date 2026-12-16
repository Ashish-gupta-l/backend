import mongoose, { isValidObjectId } from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import {Subscription} from "../models/subscription.models.js"
import {ApiResponse} from "../utils/ApiResponse.js"


const toggleSubscription = asyncHandler(async(req,res)=>{
    const {channelId} = req.params
    //TODO: toggle subscription

    if(!isValidObjectId(channelId)){
        throw new ApiError(400,"Invalid subscription id")
    }

    //yeh check karega ki kya yeh channel ,yeh user ne subscribe kiya hai???
    const isSubscribe = await Subscription.findOne({
        channel: channelId,      
        subscriber: req.user._id
    })

    if(!isSubscribe){
        const subscribe = await Subscription.create({
            channel: channelId,
            subscriber: req.user._id 
        })

        if(!subscribe){
            throw new ApiError(500, "something went wrong while subscribing" )
        }

        return res.status(200)
        .json(new ApiResponse(200,subscribe,"You subscribed a channel"))
    }

    const notSubscribed = await Subscription.findByIdAndDelete(isSubscribe._id)

    if(!notSubscribed){
        throw new ApiError(500,"error while unsubscribe")
    }

    return res.status(200)
    .json(new ApiResponse(200,notSubscribed,"unsubscribe successfully"))

})

// - channelId = jis channel ke subscribers dekhne hain.
// - subscriberId = jis user ne subscribe kiya hai.

// - channel filter → Mere channel ko kis-kis ne subscribe kiya?
// - subscriber filter → Maine kin-kin channels ko subscribe kiya?

// controller to return subscriber list of a channel
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    const {channelId} = req.params

    if (!isValidObjectId(channelId)) {
        throw new ApiError(400, "Invalid Channel ID");
    }

    const channelList = await Subscription.aggregate([
        {
            $match: {
                channel: new mongoose.Types.ObjectId(channelId) //aggrigate ke andar apne aap string objectId me convert nhi hota toh mongoose ke through karna important hai
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "subscriber",
                foreignField: "_id",
                as: "subscriberDetail",
                pipeline:[
                    {
                        $project: {
                            fullname:1,
                            username:1,
                            avatar:1
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                subscriber: {
                    $first: "$subscriberDetail"
                }
            }
        },
        {
            $project: {
                subscriber: 1,
                createdAt: 1
            }
        }
       
    ])

    if(!channelList){
        throw new ApiError(400,"Error while fetching channel list")
    }

    return res.status(200)
    .json(new ApiResponse(200,channelList,"all list fetched successfully"))
})


// controller to return channel list to which user has subscribed
const getSubscribedChannels = asyncHandler(async (req, res) => {
    const { subscriberId } = req.params

    if(!isValidObjectId(subscriberId)){
        throw new ApiError(400,"Invalid subscriber id")
    }

    const channelList = await Subscription.aggregate([
        {
            $match: {
                subscriber: new mongoose.Types.ObjectId(subscriberId)
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "channel",
                foreignField: "_id",
                as: "channelDetail",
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
                subscriber: {
                    $first: "$channelDetail"
                }
            }
        },
        {
            $project: {
                subscriber: 1,
                createdAt: 1
            }
        }
    ])


    if(!channelList){
        throw new ApiError(400,"Error in fetching subscriber channel list")
    }

    return res.status(200)
    .json(new ApiResponse(200,channelList,"All channel fetched successfully"))
})




export {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels
}