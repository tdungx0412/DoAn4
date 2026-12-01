import { DIA_LI } from "./dia-li";
import { GDKTPL } from "./gdktpl";
import { HOA_HOC } from "./hoa-hoc";
import { LICH_SU } from "./lich-su";
import { SINH_HOC } from "./sinh-hoc";
import { TIENG_ANH } from "./tieng-anh";
import { TIN_HOC } from "./tin-hoc";
import { TOAN } from "./toan";
import { VAT_LI } from "./vat-li";
import type { PracticeSubject } from "./types";

export type { PracticeQuestion, PracticeSubject, PracticeTopic } from "./types";

/** Điểm mỗi câu: 40 câu x 0,25 = 10 điểm. */
export const PRACTICE_POINTS_PER_QUESTION = 0.25;
/** Số câu tối thiểu của một đề luyện tập. */
export const PRACTICE_MIN_QUESTIONS = 40;

/** Nội dung kho đề luyện tập, theo thứ tự hiển thị các môn. */
export const PRACTICE_SUBJECTS: PracticeSubject[] = [TOAN, VAT_LI, HOA_HOC, SINH_HOC, TIENG_ANH, LICH_SU, DIA_LI, GDKTPL, TIN_HOC];
