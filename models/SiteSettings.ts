import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISiteSettings extends Document {
  key: string;
  Jordan: {
    rreReview: string;
    riReview: string;
  };
  Egypt: {
    rreReview: string;
    riReview: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const CountryReviewLinksSchema = new Schema(
  {
    rreReview: { type: String, trim: true, default: "" },
    riReview: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const SiteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: {
      type: String,
      unique: true,
      default: "global",
      index: true,
    },
    Jordan: {
      type: CountryReviewLinksSchema,
      default: () => ({ rreReview: "", riReview: "" }),
    },
    Egypt: {
      type: CountryReviewLinksSchema,
      default: () => ({ rreReview: "", riReview: "" }),
    },
  },
  {
    timestamps: true,
    collection: "sitesettings",
  }
);

const SiteSettings: Model<ISiteSettings> =
  mongoose.models.SiteSettings ||
  mongoose.model<ISiteSettings>("SiteSettings", SiteSettingsSchema);

export default SiteSettings;
