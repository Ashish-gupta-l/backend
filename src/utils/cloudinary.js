import { v2 as cloudinary } from "cloudinary";
import { log } from "console";
import fs from "fs"


cloudinary.config({ 
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
  api_key: process.env.CLOUDINARY_API_KEY, 
  api_secret: process.env.CLOUDINARY_API_SECRET
});


const uploadOnCloudinary = async (localFilePath) => {
    try {
        if(!localFilePath) return null;
        //upload the file
        const response = await cloudinary.uploader.upload(localFilePath,{
            resource_type: "auto"
        })
        //file has been uploaded successfully
        // console.log("file is uploaded on cloudinary",response.url);
        fs.unlinkSync(localFilePath)  //local file se delete karta hai
        // console.log(response);
        
        return response
    } catch (error) {
        fs.unlinkSync(localFilePath) //remove the locally save temporary file as the upload operation get failed
        return null;
    }

}

const deleteOnCloudinary = async (filePath,type) => {
    try {
        if(!filePath) return null;
        // console.log(filePath);  //http://res.cloudinary.com/dpiqbtxb7/image/upload/v1796959393/tu2mhhdudftdzhufcgj.jpg
        
        const fileName = filePath.split("/").pop().split(".")[0];
        console.log(fileName); //tu2mrmhhddduhufcgj
        
        const response = await cloudinary.uploader.destroy(fileName,{
            resource_type: type
        })
        // console.log(response);  //{ result: 'ok' }
        

        return response
        
    } catch (error) {
        return null;
        // console.log("Actual error:", error);
        // console.log("Error details:", JSON.stringify(error, null, 2));
        // throw error;
    }
}


export {uploadOnCloudinary,deleteOnCloudinary}