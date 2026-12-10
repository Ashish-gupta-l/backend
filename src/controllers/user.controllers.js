import {asyncHandler} from "../utils/asyncHandler.js"
import {ApiError} from "../utils/ApiError.js"
import {User} from "../models/user.models.js"
import {uploadOnCloudinary} from "../utils/cloudinary.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import jwt from "jsonwebtoken"
import mongoose from "mongoose"

const generateAccessTokenAndRefreshToken = async(userId)=>{
    try {
        const user = await User.findOne(userId)
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()

        user.refreshToken = refreshToken
        await user.save({validateBeforeSave: false})

        return {accessToken, refreshToken}

    } catch (error) {
        throw new ApiError(500, "something went wrong while generating access and refresh token")
    }
}

const registerUser = asyncHandler(async (req,res) => {
    // get user detail from frontend
    // validation - not null
    // check if user is already exists: username, email
    // check for images, check for avatar
    // upload them to cloudinary ,avatar 
    // create user object - create entry in db
    // remove password and refresh token field from response
    // check for user creation
    // return res


    const {fullname,email,username,password} = req.body
    // console.log(req.body);
    // console.log("email: ",email);
    // console.log("password: ",password);

    if(
        [fullname,email,username,password].some((field)=> field?.trim() === "")
    ){
        throw new ApiError(400,"All fields are required")
    }else if(!email.includes("@")){
        throw new ApiError(400,"email is wrong")
    }

    const existedUser = await User.findOne({
        $or: [{username}, {email}]
    })
    
    if(existedUser){
        throw new ApiError(409,"User with email and username already exist")
    }

    
    
    const avatarLocalPath = req.files?.avatar[0]?.path;
    //const coverImageLocalPath = req.files?.coverImage[0]?.path;
    let coverImageLocalPath;
    if(req.files && Array.isArray(req.files.coverImage) && req.files.coverImage.length > 0){
        coverImageLocalPath = req.files.coverImage[0].path
    }
        
        // console.log(req.files.avatar[0]);

    if(!avatarLocalPath){
        throw new ApiError(400,"avatar is required")
    }

    const avatar = await uploadOnCloudinary(avatarLocalPath)
    const coverImage = await uploadOnCloudinary(coverImageLocalPath)

    if(!avatar){
       throw new ApiError(400,"avatar is required") 
    }

    const user = await User.create({
        fullname,
        avatar: avatar.url,
        coverImage: coverImage?.url || "",
        email,
        password,
        username: username.toLowerCase()
    })

    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken"
    )

    if(!createdUser){
        throw new ApiError(500,"Something went wrong while registering user")
    }

    return res.status(201).json(
        new ApiResponse(200,createdUser,"User Registered Successfully")
    )

})

const loginUser = asyncHandler( async (req,res) => {
    //req body -> data
    //username or email
    //find the user
    //password check
    //access and refresh token
    //send cookie

    const {username,email,password} = req.body

    if(!(username || email)){
        throw new ApiError(400,"username or email required");
    }

    const user = await User.findOne({
        $or: [{username},{email}]
    })

    if(!user){
        throw new ApiError(401,"user not found")
    }

    const isPasswordValid = await user.isPassword(password)

    if(!isPasswordValid){
        throw new ApiError(409,"Password is wrong")
    }

    const {accessToken,refreshToken} = await generateAccessTokenAndRefreshToken(user._id)

    // console.log(accessToken);
    // console.log(refreshToken);
    

    const loggedInUser = await User.findById(user._id).select("-password -refreshToken")

    const options = {
        httpOnly: true,   //isse only modify by server,not by frontend
        secure: true
    }

    return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
        new ApiResponse(
            200,
            {
                user: loggedInUser, accessToken, refreshToken  //giving access to frontent so they handle tokens
            },
            "User logged In successfully"
        )
    )

})

const logoutUser = asyncHandler( async (req,res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                refreshToken: undefined
            }
        },
        {
            new: true
        }
    )

    const options = {
        httpOnly: true,   //isse only modify by server,not by frontend
        secure: true
    }

    return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(
        200,{},"user logout successfully"
    ))
})

const AccessRefreshToken = asyncHandler( async (req,res)=> {
    const incomingRefreshToken = req.cookie.refreshToken || req.body.refreshToken

    if(!incomingRefreshToken){
        throw new ApiError(401,"unauthorized token")
    }

    try {
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )
    
        const user = await User.findById(decodedToken?._id)
    
        if(!user){
            throw new ApiError(401,"Invalid refresh token")
        }
    
        if (incomingRefreshToken !== user?.refreshToken) {
            throw new ApiError(409,"Refresh token is expired or used")
        }
    
        const {accessToken, newRefreshToken} = await generateAccessTokenAndRefreshToken(user._id)
    
        const options = {
            httpOnly: true,
            secure: true
        }
    
        return res
        .status(200)
        .cookie("accessToken",accessToken,options)
        .cookie("refreshToken",newRefreshToken,options)
        .json(
            new ApiResponse(
                200,
                {
                    accessToken,
                    refreshToken: newRefreshToken
                },
                "Access Token Refreshed"
            )
        )
    } catch (error) {
        throw new ApiError(400,error?.message || "Invalid refresh token")
    }
})

const changeCurrentPassword = asyncHandler( async (req,res)=> {
    const {oldPassword,newPassword} = req.body

    const user = await User.findById(req.user?._id)

    const isPasswordCorrect = await isPassword(oldPassword);

    if(!isPasswordCorrect){
        throw new ApiError(400,"please enter right password")
    }

    user.password = newPassword;
    await user.save({validateBeforeSave: false})

    return res
    .status(200)
    .json(new ApiResponse(200,{},"password changed successfully"))
    
})

const getCurrentUser = asyncHandler( async (req,res)=>{
    return res
    .status(200)
    .json(new ApiResponse(200 ,req.user ,"current user fetched successfully"))
})

const updateAccountDetails = asyncHandler(async (req,res)=>{

    const {fullname,email} = req.body

    if(!fullname || !email){
        throw new ApiError(401,"All fields are required")
    }

    const user = await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                fullname,
                email: email
            }
        },
        {
            new: true //updated value db me dikhayega
        }
    ).select("-password")

    return res
    .status(200)
    .json(new ApiResponse(200,user,"Account detail updated successfully"))
})

const updateUserAvatar = asyncHandler( async (req,res)=>{
    const avatarFilePath = req.field?.path

    if(!avatarFilePath){
        throw new ApiError(400,"file are missing")
    }

    const avatar = uploadOnCloudinary(avatarFilePath)

    if(!avatar){
        throw new ApiError(400,"avatar uploading error")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                avatar: avatar.url
            }
        },
        {
            new: true
        }
    ).select("-password")

    return res
    .status(200)
    .json(new ApiResponse(200,user,"avatar updated successfully"))
})

const updateUserCoverImage = asyncHandler( async (req,res)=>{
    const coverImageFilePath = req.field?.path

    if(!coverImageFilePath){
        throw new ApiError(400,"file are missing")
    }

    const coverImage = uploadOnCloudinary(coverImageFilePath)

    if(!coverImage){
        throw new ApiError(400,"coverImage uploading error")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                coverImage: coverImage.url
            }
        },
        {
            new: true
        }
    ).select("-password")

    return res
    .status(200)
    .json(new ApiResponse(200,user,"coverImage updated successfully"))
})

const getuserChannelProfile = asyncHandler( async(req,res)=>{
    const {username} = req.params
    if(!username?.trim()){
        throw new ApiError(400,"username not found")
    }

    const channel = await User.aggregate([
        {
            $match: {
                username: username?.toLowerCase()
            }
        },
        {   //2 data ko combine karne ke liye lookup use karte hai
            $lookup: {
                from: "subscriptions",  //kaha se dekhna chahte hoo??
                localField: "_id",      
                foreignField: "channel",
                as: "subscribers" 
            }
        },
        {
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "subscriber",
                as: "subscribedTo"  //maine kiya hai
            }
        },
        {   //aditional field add kar deta hai
            $addFields: {
                subscribersCount: {
                    $size: "$subscribers"
                },
                channelsSubscribedToCount: {
                    $size: "$subscribedTo"
                },
                isSubscribed: {
                    $cond: {
                        if: {$in: [req.user?._id,"$subscribers.subscriber"]},
                        then: true,
                        else: false
                    }
                }
            }
        },
        {   //projection deta hai ki main all value ko nhi dunga ,only selected value dunga
            $project:{
                fullname: 1,
                username: 1,
                subscribersCount: 1,
                channelsSubscribedToCount: 1,
                isSubscribed: 1,
                avatar: 1,
                coverImage: 1,
                email: 1
            }
        }
    ])

    console.log(channel);

    if(!channel?.length){
        throw new ApiError(404,"channel does not exist")
    }
    
    return res
    .status(200)
    .json(new ApiResponse(200,channel[0],"channel fetched successfully"))

})

const getWatchHistory = asyncHandler(async(req,res)=>{
    const user = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(req.user._id)
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "watchHistory",
                foreignField: "_id",
                as: "watchHistory",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField:"_id",
                            as: "owner",
                            pipeline: [
                                {
                                    $project: {
                                        fullname: 1,
                                        username:1,
                                        avatar:1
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
                    }
                ]
            }
        }
    ])

    return res
    .status(200)
    .json(
        new ApiResponse(200, user[0].watchHistory, "Watch history fetch successfully")
    )
})

export {
    registerUser,
    loginUser,
    logoutUser,
    AccessRefreshToken,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getuserChannelProfile,
    getWatchHistory
}