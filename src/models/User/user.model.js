import mongoose from "mongoose";

/**
 * @module User
 * @description Stores user details including role and academic info
 */
const userSchema = new mongoose.Schema({
    /**
     * @field name
     * @type {String}
     * @required true
     * @description Full name of the user
     */
    name: { type: String, required: true },

    /**
     * @field email
     * @type {String}
     * @required true
     * @unique true
     * @description User email for login and communication
     */
    email: { type: String, required: true, unique: true },

    /**
     * @field password
     * @type {String}
     * @required true
     * @description Hashed password for authentication
     */
    password: { type: String, required: true },

    /**
     * @field role
     * @type {String}
     * @enum ["user", "admin"]
     * @default "user"
     * @description Role of the user for authorization
     */
    role: { type: String, enum: ["user", "admin"], default: "user" },

    /**
     * @field rollno
     * @type {String}
     * @required true
     * @unique true
     * @description Student roll number (academic identifier)
     */
    rollno: { type: String, required: true, unique: true },

    /**
     * @field branch
     * @type {String}
     * @required true
     * @description Academic branch/department
     */
    branch: { type: String, required: true },

    /**
     * @field year
     * @type {Number}
     * @required true
     * @description Academic year
     */
    year: { type: Number, required: true },

    /**
     * @field userType
     * @type {String}
     * @enum ["member", "ordinary"]
     * @default "ordinary"
     * @description Differentiates core DSC members (registered via team-signup) from ordinary users
     */
    userType: { type: String, enum: ["member", "ordinary"], default: "ordinary" }
}, {
    timestamps: true // Automatically adds createdAt and updatedAt fields
});

export default mongoose.model("User", userSchema);

