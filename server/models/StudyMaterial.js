const mongoose = require('mongoose');

const studyMaterialSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },   // e.g., DBMS, DSA, OS
    semester: { type: String, required: true, trim: true },  // e.g., Sem 5
    type: {
      type: String,
      enum: ['NOTES', 'PYQ', 'LAB', 'OTHER'],
      default: 'NOTES',
    },
    fileUrl: { type: String, required: true },
    fileUrls: [{ type: String }],
    fileName: { type: String, required: true },
    downloads: { type: Number, default: 0 },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StudyMaterial', studyMaterialSchema);
