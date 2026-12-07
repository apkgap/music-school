package model

// TeacherProfile holds optional contact, address and teaching details.
type TeacherProfile struct {
	Nickname             string `json:"nickname,omitempty"`
	StaffCode            string `json:"staff_code,omitempty"`
	StartDate            string `json:"start_date,omitempty"`
	Branch               string `json:"branch,omitempty"`
	AlternatePhone       string `json:"alternate_phone,omitempty"`
	WorkEmail            string `json:"work_email,omitempty"`
	LineID               string `json:"line_id,omitempty"`
	LineURL              string `json:"line_url,omitempty"`
	FacebookURL          string `json:"facebook_url,omitempty"`
	InstagramURL         string `json:"instagram_url,omitempty"`
	TikTokURL            string `json:"tiktok_url,omitempty"`
	YouTubeURL           string `json:"youtube_url,omitempty"`
	WebsiteURL           string `json:"website_url,omitempty"`
	Address              string `json:"address,omitempty"`
	Subdistrict          string `json:"subdistrict,omitempty"`
	District             string `json:"district,omitempty"`
	Province             string `json:"province,omitempty"`
	PostalCode           string `json:"postal_code,omitempty"`
	Country              string `json:"country,omitempty"`
	EmergencyName        string `json:"emergency_name,omitempty"`
	EmergencyRelation    string `json:"emergency_relation,omitempty"`
	EmergencyPhone       string `json:"emergency_phone,omitempty"`
	Instruments          string `json:"instruments,omitempty"`
	Levels               string `json:"levels,omitempty"`
	AgeGroups            string `json:"age_groups,omitempty"`
	ClassFormats         string `json:"class_formats,omitempty"`
	Languages            string `json:"languages,omitempty"`
	Education            string `json:"education,omitempty"`
	Certifications       string   `json:"certifications,omitempty"`
	CertificateImages    []string `json:"certificate_images,omitempty"`
	Experience           string   `json:"experience,omitempty"`
	Bio                  string `json:"bio,omitempty"`
	Availability         string `json:"availability,omitempty"`
	EmploymentType       string `json:"employment_type,omitempty"`
	Coordinator          string `json:"coordinator,omitempty"`
	Notes                string `json:"notes,omitempty"`
	NotAcceptingStudents bool   `json:"not_accepting_students,omitempty"`
}

type TeacherWithProfile struct {
	User    User            `json:"user"`
	Profile *TeacherProfile `json:"profile,omitempty"`
	CanEdit bool            `json:"can_edit"`
}

type SaveTeacherRequest struct {
	UpsertUserRequest
	Profile *TeacherProfile `json:"profile"`
}
