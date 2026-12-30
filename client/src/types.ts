export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  designation: string;
  organization: string;
  avatar_url: string;
  created_at?: string;
}

export interface Event {
  id: string;
  owner_id: string;
  name: string;
  logo_url: string;
  banner_url: string;
  description: string;
  category: string;
  event_type?: string;
  theme_preset?: string;
  visual_style?: string;
  secondary_color?: string;
  background_color?: string;
  font_family?: string;
  custom_metadata_json?: string;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  venue: string;
  reg_start_date: string;
  reg_end_date: string;
  organizer_name: string;
  contact_email: string;
  contact_phone: string;
  website_url: string;
  social_links_json: string;
  theme_color: string;
  accent_color: string;
  branding_json: string;
  status: 'Draft' | 'Upcoming' | 'Ongoing' | 'Completed' | 'Cancelled';
  created_at: string;
  user_role?: string;
  participant_count?: number;
  checked_in_count?: number;
  category_count?: number;
  emails_sent_count?: number;
  id_cards_count?: number;
  certificates_count?: number;
  designs_count?: number;
}

export interface EventBrandKit {
  id: string;
  event_id: string;
  logo_url: string;
  organization_logo_url: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  background_color: string;
  heading_font: string;
  body_font: string;
  background_style: string;
  sponsor_logos_json: string;
  guidelines: string;
  updated_at?: string;
}

export interface DesignElement {
  id: string;
  type: 'text' | 'rect' | 'circle' | 'triangle' | 'star' | 'diamond' | 'line' | 'badge' | 'image' | 'svg';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked?: boolean;
  hidden?: boolean;
  brandRole?: 'primary' | 'secondary' | 'accent' | 'heading' | 'body' | 'border' | 'background' | '';
  // Shape & styling
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  borderRadius?: number;
  shadow?: boolean;
  // Text
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: '400' | '500' | '600' | '700' | '800';
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline';
  textAlign?: 'left' | 'center' | 'right';
  lineHeight?: number;
  letterSpacing?: number;
  // Image
  src?: string;
  objectFit?: 'cover' | 'contain' | 'fill';
  // Decorative SVG key
  svgKey?: 'circuit_corner' | 'floral_corner' | 'confetti_cluster' | 'balloon_pair' | 'laurel_crest' | 'geometric_accent' | 'ribbon_banner';
}

export interface DesignPage {
  id: string;
  name: string;
  backgroundColor: string;
  backgroundGradient?: string;
  backgroundImage?: string;
  backgroundOpacity?: number;
  useBrandBackground?: boolean;
  elements: DesignElement[];
}

export interface DesignRecord {
  id: string;
  event_id: string | null;
  owner_id: string;
  title: string;
  category: string;
  subcategory: string;
  dimension_preset: string;
  width_px: number;
  height_px: number;
  unit: 'px' | 'in' | 'cm' | 'mm';
  width_value: number;
  height_value: number;
  dpi: number;
  status: 'Draft' | 'Saved' | 'Archived';
  is_favorite: number;
  is_ai_generated: number;
  ai_prompt: string;
  thumbnail_data_url: string;
  color_theme_id: string;
  canvas_pages_json?: string;
  tags_json: string;
  created_at: string;
  updated_at: string;
  event_name?: string;
  event_category?: string;
  event_theme_color?: string;
  version_count?: number;
}

export interface DesignVersion {
  id: string;
  design_id: string;
  version_number: number;
  label: string;
  thumbnail_data_url: string;
  created_by: string | null;
  created_at: string;
}

export interface DesignAsset {
  id: string;
  event_id: string | null;
  owner_id: string;
  name: string;
  url: string;
  asset_type: 'upload' | 'ai_generated' | 'sponsor_logo' | 'reference';
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface AIStatus {
  configured: boolean;
  provider: 'openai' | 'gemini' | 'stability' | 'none';
  model: string;
  source: 'env' | 'settings' | 'none';
  configurationGuide?: {
    summary: string;
    options: string[];
  };
}

export interface ParticipantCategory {
  id: string;
  event_id: string;
  name: string;
  description: string;
  color: string;
  badge_label: string;
  participant_count?: number;
  checked_in_count?: number;
}

export interface Participant {
  id: string;
  event_id: string;
  category_id: string | null;
  category_name?: string | null;
  category_color?: string | null;
  participant_code: string;
  full_name: string;
  email: string;
  phone: string;
  organization: string;
  designation: string;
  avatar_url: string;
  registration_date: string;
  attendance_status: 'Registered' | 'Checked In' | 'Absent';
  check_in_time: string;
  custom_fields_json: string;
  qr_token: string;
}

export interface EmailTemplate {
  id: string;
  event_id: string | null;
  type: string;
  name: string;
  subject: string;
  body_html: string;
  is_system: number;
}

export interface EmailLog {
  id: string;
  event_id: string;
  participant_id: string | null;
  template_id: string | null;
  batch_id: string;
  recipient_email: string;
  recipient_name: string;
  cc: string;
  bcc: string;
  subject: string;
  body_html: string;
  attachments_json: string;
  status: 'Draft' | 'Queued' | 'Sent' | 'Failed';
  error_message: string;
  preview_url: string;
  sent_at: string;
  created_at: string;
}

export interface IdCardTemplate {
  id: string;
  event_id: string;
  name: string;
  layout: 'modern' | 'classic' | 'badge' | 'minimal';
  primary_color: string;
  secondary_color: string;
  text_color: string;
  show_photo: number;
  show_qr: number;
  show_org: number;
  show_designation: number;
  show_category: number;
  custom_footer: string;
}

export interface CertificateTemplate {
  id: string;
  event_id: string;
  name: string;
  cert_type: string;
  layout: 'classic_gold' | 'modern_minimal' | 'academic_crest' | 'tech_dark';
  title_text: string;
  subtitle_text: string;
  body_template: string;
  primary_color: string;
  accent_color: string;
  signatory_name: string;
  signatory_title: string;
  signature_url: string;
}

export interface CertificateRecord {
  id: string;
  event_id: string;
  participant_id: string;
  template_id: string | null;
  certificate_code: string;
  cert_type: string;
  recipient_name: string;
  issued_date: string;
  custom_text: string;
  status: 'Issued' | 'Revoked';
  email?: string;
  organization?: string;
  category_name?: string;
}

export interface Announcement {
  id: string;
  event_id: string;
  title: string;
  content_html: string;
  target_category_ids_json: string;
  attachments_json: string;
  image_url: string;
  status: 'Draft' | 'Scheduled' | 'Published';
  scheduled_at: string;
  published_at: string;
  author_name?: string;
  created_at: string;
}

export interface TeamMember {
  id: string;
  event_id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  permissions_json: string;
  responsibilities: string;
  status: string;
  task_count?: number;
  completed_task_count?: number;
}

export interface EventTask {
  id: string;
  event_id: string;
  assigned_to: string | null;
  assignee_name?: string;
  assignee_role?: string;
  title: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Pending' | 'In Progress' | 'Completed';
  due_date: string;
}

export interface NotificationItem {
  id: string;
  event_id: string | null;
  type: string;
  title: string;
  message: string;
  is_read: number;
  link: string;
  created_at: string;
}
