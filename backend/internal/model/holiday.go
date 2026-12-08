package model

// Holiday represents a school closure date that blocks scheduling.
type Holiday struct {
	ID          string  `json:"id"`
	HolidayDate string  `json:"holiday_date"` // YYYY-MM-DD
	Name        string  `json:"name"`
	Note        *string `json:"note,omitempty"`
}

// UpsertHolidayRequest represents payload to create or update a holiday.
type UpsertHolidayRequest struct {
	HolidayDate string  `json:"holiday_date"` // YYYY-MM-DD
	Name        string  `json:"name"`
	Note        *string `json:"note,omitempty"`
}
