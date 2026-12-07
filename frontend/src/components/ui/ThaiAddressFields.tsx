"use client";

import { useMemo } from "react";
import SearchableSelect from "@/components/ui/SearchableSelect";
import rawThaiAddress from "@/data/thai-address.json";

interface RawThaiRow {
  district: string; // แขวง / ตำบล
  amphoe: string;   // เขต / อำเภอ
  province: string; // จังหวัด
  zipcode: number | string;
}

interface NormalizedRow {
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
}

const ALL_ROWS: NormalizedRow[] = (rawThaiAddress as RawThaiRow[]).map((r) => ({
  subdistrict: r.district,
  district: r.amphoe,
  province: r.province,
  postalCode: r.zipcode ? String(r.zipcode).padStart(5, "0") : "",
}));

const PROVINCE_LIST: string[] = Array.from(
  new Set(ALL_ROWS.map((r) => r.province))
).sort((a, b) => a.localeCompare(b, "th"));

export interface ThaiAddressValue {
  address: string;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
  country?: string;
}

interface ThaiAddressFieldsProps {
  idPrefix: string;
  value: ThaiAddressValue;
  onChange: (patch: Partial<ThaiAddressValue>) => void;
  showCountry?: boolean;
  disabled?: boolean;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] transition focus:border-[#1b84ff] focus:outline-none";

export default function ThaiAddressFields({
  idPrefix,
  value,
  onChange,
  showCountry = false,
  disabled = false,
}: ThaiAddressFieldsProps) {
  const provinceOptions = useMemo(
    () => PROVINCE_LIST.map((p) => ({ value: p, label: p })),
    []
  );

  const districtOptions = useMemo(() => {
    const filtered = value.province
      ? ALL_ROWS.filter((r) => r.province === value.province)
      : ALL_ROWS;
    const unique = Array.from(new Set(filtered.map((r) => r.district))).sort(
      (a, b) => a.localeCompare(b, "th")
    );
    return unique.map((d) => ({ value: d, label: d }));
  }, [value.province]);

  const subdistrictRows = useMemo(() => {
    return ALL_ROWS.filter((r) => {
      if (value.province && r.province !== value.province) return false;
      if (value.district && r.district !== value.district) return false;
      if (
        value.postalCode &&
        value.postalCode.length === 5 &&
        !value.subdistrict &&
        r.postalCode !== value.postalCode
      ) {
        return false;
      }
      return true;
    });
  }, [value.province, value.district, value.postalCode, value.subdistrict]);

  const subdistrictOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { value: string; label: string; sublabel?: string }[] = [];
    for (const r of subdistrictRows) {
      const key = `${r.province}|${r.district}|${r.subdistrict}|${r.postalCode}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        value: key,
        label: r.subdistrict,
        sublabel: value.district
          ? r.postalCode
          : `${r.district} · ${r.province} ${r.postalCode}`,
      });
    }
    return out;
  }, [subdistrictRows, value.district]);

  const selectedSubdistrictKey = useMemo(() => {
    if (!value.subdistrict) return "";
    const exact = subdistrictRows.find(
      (r) =>
        r.subdistrict === value.subdistrict &&
        (!value.district || r.district === value.district) &&
        (!value.province || r.province === value.province)
    );
    if (!exact) return "";
    return `${exact.province}|${exact.district}|${exact.subdistrict}|${exact.postalCode}`;
  }, [subdistrictRows, value.subdistrict, value.district, value.province]);

  const handleProvinceChange = (prov: string) => {
    onChange({
      province: prov,
      district: "",
      subdistrict: "",
      postalCode: "",
    });
  };

  const handleDistrictChange = (dist: string) => {
    if (!dist) {
      onChange({ district: "", subdistrict: "", postalCode: "" });
      return;
    }
    const match = ALL_ROWS.find(
      (r) =>
        r.district === dist && (!value.province || r.province === value.province)
    );
    onChange({
      province: value.province || match?.province || "",
      district: dist,
      subdistrict: "",
      postalCode: "",
    });
  };

  const handleSubdistrictChange = (compositeKey: string) => {
    if (!compositeKey) {
      onChange({ subdistrict: "" });
      return;
    }
    const [prov, dist, sub, zip] = compositeKey.split("|");
    onChange({
      province: prov || value.province,
      district: dist || value.district,
      subdistrict: sub || "",
      postalCode: zip || value.postalCode,
    });
  };

  const handlePostalCodeChange = (zip: string) => {
    const clean = zip.replace(/[^0-9]/g, "").slice(0, 5);
    if (clean.length === 5) {
      const matches = ALL_ROWS.filter((r) => r.postalCode === clean);
      if (matches.length === 1) {
        onChange({
          postalCode: clean,
          province: matches[0].province,
          district: matches[0].district,
          subdistrict: matches[0].subdistrict,
        });
        return;
      }
      if (matches.length > 1) {
        const sameProv = matches.every((m) => m.province === matches[0].province);
        const sameDist = matches.every((m) => m.district === matches[0].district);
        onChange({
          postalCode: clean,
          province: sameProv ? matches[0].province : value.province,
          district: sameDist ? matches[0].district : value.district,
          subdistrict:
            matches.some((m) => m.subdistrict === value.subdistrict)
              ? value.subdistrict
              : "",
        });
        return;
      }
    }
    onChange({ postalCode: clean });
  };

  return (
    <div
      id={`${idPrefix}-thai-address`}
      className="music-school-thai-address-fields grid gap-4 sm:grid-cols-2"
    >
      <div id="music-school-thai-address-fields-box" className="music-school-thai-address-fields__box sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-address`}
          id="music-school-thai-address-fields-label" className="music-school-thai-address-fields__label block text-xs lg:text-sm font-normal text-[#9a9cae]"
        >
          บ้านเลขที่ / อาคาร / หมู่บ้าน / ซอย / ถนน
        </label>
        <textarea
          id={`${idPrefix}-address`}
          rows={2}
          disabled={disabled}
          value={value.address}
          onChange={(e) => onChange({ address: e.target.value })}
          placeholder="บ้านเลขที่, หมู่บ้าน, อาคาร, ซอย, ถนน..."
          className={`music-school-thai-address-fields__textarea ${INPUT_CLASS}`}
        />
      </div>

      <div id="music-school-thai-address-fields-box-2" className="music-school-thai-address-fields__box-2">
        <label
          htmlFor={`${idPrefix}-province`}
          id="music-school-thai-address-fields-label-2" className="music-school-thai-address-fields__label-2 block text-xs lg:text-sm font-normal text-[#9a9cae]"
        >
          จังหวัด
        </label>
        <SearchableSelect
          id={`${idPrefix}-province`}
          value={value.province}
          placeholder="เลือกจังหวัด"
          searchPlaceholder="ค้นหาจังหวัด..."
          emptyText="ไม่พบจังหวัด"
          options={provinceOptions}
          onChange={handleProvinceChange}
          triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
        />
      </div>

      <div id="music-school-thai-address-fields-box-3" className="music-school-thai-address-fields__box-3">
        <label
          htmlFor={`${idPrefix}-district`}
          id="music-school-thai-address-fields-label-3" className="music-school-thai-address-fields__label-3 block text-xs lg:text-sm font-normal text-[#9a9cae]"
        >
          เขต / อำเภอ
        </label>
        <SearchableSelect
          id={`${idPrefix}-district`}
          value={value.district}
          placeholder={
            value.province ? "เลือกเขต / อำเภอ" : "เลือกเขต / อำเภอ (หรือเลือกจังหวัดก่อน)"
          }
          searchPlaceholder="ค้นหาเขต / อำเภอ..."
          emptyText="ไม่พบเขต / อำเภอ"
          options={districtOptions}
          onChange={handleDistrictChange}
          triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
        />
      </div>

      <div id="music-school-thai-address-fields-box-4" className="music-school-thai-address-fields__box-4">
        <label
          htmlFor={`${idPrefix}-subdistrict`}
          id="music-school-thai-address-fields-label-4" className="music-school-thai-address-fields__label-4 block text-xs lg:text-sm font-normal text-[#9a9cae]"
        >
          แขวง / ตำบล
        </label>
        <SearchableSelect
          id={`${idPrefix}-subdistrict`}
          value={selectedSubdistrictKey}
          placeholder={
            value.subdistrict ? value.subdistrict : "เลือกแขวง / ตำบล"
          }
          searchPlaceholder="ค้นหาแขวง / ตำบล หรือรหัสไปรษณีย์..."
          emptyText="ไม่พบแขวง / ตำบล"
          options={subdistrictOptions}
          onChange={handleSubdistrictChange}
          triggerClassName="mt-1.5 w-full py-2 text-xs lg:text-sm"
        />
      </div>

      <div id="music-school-thai-address-fields-box-5" className="music-school-thai-address-fields__box-5">
        <label
          htmlFor={`${idPrefix}-postal-code`}
          id="music-school-thai-address-fields-label-5" className="music-school-thai-address-fields__label-5 block text-xs lg:text-sm font-normal text-[#9a9cae]"
        >
          รหัสไปรษณีย์
        </label>
        <input
          id={`${idPrefix}-postal-code`}
          type="text"
          inputMode="numeric"
          maxLength={5}
          disabled={disabled}
          value={value.postalCode}
          onChange={(e) => handlePostalCodeChange(e.target.value)}
          placeholder="เช่น 10330 (พิมพ์เพื่อกรองอัตโนมัติ)"
          className={`music-school-thai-address-fields__input ${INPUT_CLASS}`}
        />
      </div>

      {showCountry && (
        <div id="music-school-thai-address-fields-box-6" className="music-school-thai-address-fields__box-6">
          <label
            htmlFor={`${idPrefix}-country`}
            id="music-school-thai-address-fields-label-6" className="music-school-thai-address-fields__label-6 block text-xs lg:text-sm font-normal text-[#9a9cae]"
          >
            ประเทศ
          </label>
          <input
            id={`${idPrefix}-country`}
            type="text"
            disabled={disabled}
            value={value.country ?? "ไทย"}
            onChange={(e) => onChange({ country: e.target.value })}
            placeholder="ไทย"
            className={`music-school-thai-address-fields__input-2 ${INPUT_CLASS}`}
          />
        </div>
      )}
    </div>
  );
}
