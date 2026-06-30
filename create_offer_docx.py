#!/usr/bin/env python3
# -*- coding: utf-8 -*-

from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

doc = Document()

# Set RTL direction for the document
style = doc.styles['Normal']
font = style.font
font.name = 'Arial'
font.size = Pt(12)
style.element.rPr.rFonts.set(qn('w:eastAsia'), 'Arial')

# Helper function to add RTL paragraph
def add_rtl_paragraph(text, bold=False, size=12, color=None, alignment=WD_ALIGN_PARAGRAPH.RIGHT):
    p = doc.add_paragraph()
    p.alignment = alignment
    p.paragraph_format.space_after = Pt(6)
    run = p.add_run(text)
    run.bold = bold
    run.font.size = Pt(size)
    run.font.name = 'Arial'
    if color:
        run.font.color.rgb = RGBColor(*color)
    return p

# Helper function to add table with RTL
def add_table_rtl(headers, rows):
    table = doc.add_table(rows=len(rows)+1, cols=len(headers))
    table.style = 'Table Grid'
    
    # Header row
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = header
        for paragraph in cell.paragraphs:
            paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            for run in paragraph.runs:
                run.bold = True
                run.font.size = Pt(11)
    
    # Data rows
    for row_idx, row_data in enumerate(rows):
        for col_idx, cell_data in enumerate(row_data):
            cell = table.rows[row_idx+1].cells[col_idx]
            cell.text = str(cell_data)
            for paragraph in cell.paragraphs:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                for run in paragraph.runs:
                    run.font.size = Pt(10)
    
    return table

# Title
title = doc.add_heading('عرض فني ومالي', level=0)
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
for run in title.runs:
    run.font.color.rgb = RGBColor(44, 90, 160)

subtitle = doc.add_heading('منصة إدارة الفعاليات', level=1)
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER

doc.add_paragraph()
add_rtl_paragraph('رقم الوثيقة: EO-OFFER-2026-001', bold=True, alignment=WD_ALIGN_PARAGRAPH.CENTER)
add_rtl_paragraph('التاريخ: 24 يونيو 2026', alignment=WD_ALIGN_PARAGRAPH.CENTER)
add_rtl_paragraph('صالح حتى: 24 أغسطس 2026', alignment=WD_ALIGN_PARAGRAPH.CENTER)
add_rtl_paragraph('العملة: دينار ليبي (LYD)', bold=True, alignment=WD_ALIGN_PARAGRAPH.CENTER)

doc.add_page_break()

# Section 1
doc.add_heading('1. الملخص التنفيذي', level=1)

add_rtl_paragraph(
    'تقدم هذه الوثيقة عرضاً فنياً ومالياً شاملاً لمنصة إدارة الفعاليات - '
    'حل متكامل لإدارة الفعاليات الطبية مصمم خصيصاً للشركات التي تنظم فعاليات دورية '
    'مع دعوات الأطباء، والاتصالات الآلية، ونظام تسجيل الحضور عبر رموز QR، والتقارير الفورية.'
)

doc.add_heading('المزايا الرئيسية:', level=2)

features = [
    'إدارة مركزية للفعاليات - تنظيم وإدارة فعاليات متعددة',
    'دعوات الأطباء الآلية - عبر واتساب ورسائل احترافية',
    'نظام تسجيل حضور آمن - رموز QR مع تطبيق مسح على الهاتف المحمول',
    'لوحات معلومات فورية - تقارير شاملة وتحليلات',
    'دعم كامل للعربية والإنجليزية - واجهة تدعم الكتابة من اليمين لليسار'
]

for feature in features:
    add_rtl_paragraph(f'✅ {feature}')

doc.add_page_break()

# Section 2
doc.add_heading('2. نظرة عامة على المنصة', level=1)

doc.add_heading('2.1 قدرات المنصة', level=2)

add_rtl_paragraph('منصة إدارة الفعاليات هي حل سحابي حديث يعتمد على أحدث التقنيات ويوفر:')

doc.add_heading('إدارة الفعاليات:', level=3)
for item in ['إنشاء وإدارة فعاليات متعددة', 'دعم الفعاليات متعددة الأيام', 'تحديد سعة الحضور اليومية', 'إدارة المواعيد والجداول الزمنية']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('إدارة قاعدة بيانات الأطباء:', level=3)
for item in ['ملفات شخصية شاملة للأطباء', 'تكامل مع واتساب للتواصل', 'إدارة الموافقات والاشتراكات', 'تصنيف حسب التخصص']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('نظام الدعوات الآلي:', level=3)
for item in ['إرسال دعوات واتساب تلقائية', 'توليد رسائل دعوة احترافية PDF', 'تتبع حالة التسليم', 'معالجة الدفعات الكبيرة']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('نظام تسجيل الحضور:', level=3)
for item in ['رموز QR مشفرة وآمنة', 'تطبيق مسح على الهاتف المحمول', 'عملية تحقق من خطوتين', 'تسجيل يدوي للحضور بدون موعد']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('التقارير والتحليلات:', level=3)
for item in ['لوحات معلومات فورية', 'معدلات الحضور والغياب', 'تحليلات الأداء', 'تصدير البيانات بصيغ متعددة']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('2.2 الأمان والحماية', level=2)
for item in ['رموز QR مشفرة وغير قابلة للنقر', 'التحقق من التوقيعات الرقمية', 'التحكم في الوصول القائم على الأدوار', 'تسجيل تدقيق كامل لجميع العمليات', 'تشفير البيانات أثناء النقل والتخزين']:
    add_rtl_paragraph(f'• {item}')

doc.add_page_break()

# Section 3
doc.add_heading('3. العرض الفني', level=1)
doc.add_heading('3.1 الباقة الأساسية - المواصفات الفنية', level=2)

add_rtl_paragraph('المزايا الأساسية المشمولة:', bold=True)

headers = ['الميزة', 'التفاصيل']
rows = [
    ['الفعاليات شهرياً', 'فعالية واحدة'],
    ['قاعدة بيانات الأطباء', 'حتى 300 طبيب'],
    ['حسابات المستخدمين', '1 مدير، 5 مندوبين، 2 مشاهد'],
    ['نظام رموز QR', 'توليد غير محدود مع توقيعات مشفرة'],
    ['نظام تسجيل الحضور', 'تطبيق mobile مع عملية تحقق من خطوتين'],
    ['لوحة المعلومات والتقارير', 'مقاييس فورية وتقارير أساسية'],
    ['تصدير البيانات', 'بصيغ CSV و Excel'],
    ['اللغات', 'العربية والإنجليزية مع دعم RTL'],
    ['التخزين السحابي', '10 جيجابايت']
]
add_table_rtl(headers, rows)

doc.add_paragraph()
doc.add_heading('الأدوار والصلاحيات:', level=3)

add_rtl_paragraph('المدير (1 مستخدم):', bold=True)
for item in ['وصول كامل للنظام', 'إنشاء وإدارة الفعاليات', 'إدارة قاعدة بيانات الأطباء', 'إدارة حسابات المستخدمين']:
    add_rtl_paragraph(f'• {item}')

add_rtl_paragraph('مندوب طبي (5 مستخدمين):', bold=True)
for item in ['مسح رموز QR عبر الهاتف', 'إمكانية تسجيل الحضور اليدوي', 'عرض الأطباء المعينين']:
    add_rtl_paragraph(f'• {item}')

add_rtl_paragraph('مشاهد (2 مستخدمين):', bold=True)
for item in ['وصول للقراءة فقط للوحات المعلومات', 'عرض التقارير']:
    add_rtl_paragraph(f'• {item}')

doc.add_paragraph()
add_rtl_paragraph('البنية التحتية:', bold=True)

headers = ['المكون', 'المواصفات']
rows = [
    ['الاستضافة', 'سحابة VPS (اتاحة 99.5%)'],
    ['قاعدة البيانات', 'PostgreSQL مع نسخ احتياطي تلقائي'],
    ['التشفير', 'TLS/SSL'],
    ['النسخ الاحتياطي', 'يومي تلقائي (احتفاظ لمدة 30 يوم)'],
    ['المراقبة', 'مراقبة 24/7 مع تنبيهات فورية']
]
add_table_rtl(headers, rows)

doc.add_paragraph()
add_rtl_paragraph('الدعم والصيانة الشهرية المشمولة:', bold=True)

headers = ['الخدمة', 'التفاصيل']
rows = [
    ['مراقبة النظام', 'مراقبة الاتاحة 24/7 مع تنبيهات فورية'],
    ['إصلاح الأخطاء', 'أولوية في حل أي مشاكل في النظام'],
    ['التحديثات الأمنية', 'تطبيق أحدث تصحيحات الأمان فوراً'],
    ['تحسين الأداء', 'تحسين استعلامات قاعدة البيانات وضبط الخادم'],
    ['تحديثات المزايا', 'تحسينات مستمرة ومزايا جديدة'],
    ['الدعم الفني', 'دعم بالبريد الإلكتروني خلال ساعات العمل'],
    ['النسخ الاحتياطي', 'نسخ احتياطي يومي تلقائي مع احتفاظ 30 يوم']
]
add_table_rtl(headers, rows)

doc.add_page_break()

# Section 3.2 - Add-ons
doc.add_heading('3.2 الخدمات الإضافية الاختيارية', level=2)

add_rtl_paragraph('نظام رسائل واتساب - 1,000 دينار ليبي/شهر', bold=True)
for item in ['تكامل مع واتساب للأعمال', 'إرسال دعوات تلقائية', 'تتبع حالة التسليم', 'حتى 1,000 رسالة/شهر مشمولة']:
    add_rtl_paragraph(f'• {item}')

doc.add_paragraph()
add_rtl_paragraph('توليد رسائل الدعوة - 500 دينار ليبي/شهر', bold=True)
for item in ['توليد PDF احترافي', 'تضمين رمز QR في الرسالة', 'تكامل شعار الشركة', 'دعم متعدد اللغات']:
    add_rtl_paragraph(f'• {item}')

doc.add_paragraph()
add_rtl_paragraph('معالجة دفعات الرسائل - 500 دينار ليبي/شهر', bold=True)
for item in ['توليد PDF جماعي', 'حتى 100 رسالة لكل دفعة', 'حتى 10 دفعات شهرياً']:
    add_rtl_paragraph(f'• {item}')

doc.add_paragraph()
add_rtl_paragraph('مجموعة التحليلات المتقدمة - 600 دينار ليبي/شهر', bold=True)
for item in ['لوحة معلومات مخصصة', 'تحليل الاتجاهات والتنبؤ', 'تصدير بصيغ PDF/PPT']:
    add_rtl_paragraph(f'• {item}')

doc.add_paragraph()
add_rtl_paragraph('موارد إضافية:', bold=True)

headers = ['المورد', 'السعر']
rows = [
    ['فعالية إضافية', '400 دينار/فعالية'],
    ['مندوب إضافي', '150 دينار/شهر'],
    ['مدير إضافي', '200 دينار/شهر'],
    ['مشاهد إضافي', '100 دينار/شهر'],
    ['100 طبيب إضافي', '150 دينار/شهر']
]
add_table_rtl(headers, rows)

doc.add_page_break()

# Section 4 - Financial
doc.add_heading('4. العرض المالي', level=1)
doc.add_heading('4.1 تسعير الباقة الأساسية', level=2)

add_rtl_paragraph('الاشتراك الشهري:', bold=True)

headers = ['البند', 'السعر (دينار ليبي)']
rows = [
    ['رخصة المنصة الأساسية', '1,800 دينار/شهر'],
    ['الدعم والصيانة الشهرية', '700 دينار/شهر'],
    ['إجمالي التكلفة الشهرية', '2,500 دينار/شهر']
]
table = add_table_rtl(headers, rows)
# Highlight last row
for cell in table.rows[-1].cells:
    for paragraph in cell.paragraphs:
        for run in paragraph.runs:
            run.bold = True

doc.add_paragraph()
add_rtl_paragraph('الاشتراك السنوي (موصى به):', bold=True)

headers = ['البند', 'السعر (دينار ليبي)']
rows = [
    ['رخصة المنصة السنوية', '18,000 دينار/سنة'],
    ['الدعم والصيانة السنوية', '7,000 دينار/سنة'],
    ['المجموع الفرعي', '25,000 دينار/سنة'],
    ['خصم سنوي (17%)', '-5,000 دينار'],
    ['إجمالي التكلفة السنوية', '20,000 دينار/سنة']
]
table = add_table_rtl(headers, rows)
# Highlight discount and total
for row_idx in [3, 4]:
    for cell in table.rows[row_idx].cells:
        for paragraph in cell.paragraphs:
            for run in paragraph.runs:
                run.bold = True

doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p.add_run('الوفورات السنوية: 5,000 دينار (ما يعادل شهرين مجاناً)')
run.bold = True
run.font.size = Pt(14)
run.font.color.rgb = RGBColor(40, 167, 69)

doc.add_page_break()

# Section 4.2 - Add-ons pricing
doc.add_heading('4.2 أسعار الخدمات الإضافية', level=2)

headers = ['الخدمة الإضافية', 'السعر الشهري']
rows = [
    ['رسائل واتساب (1,000 رسالة)', '1,000 دينار'],
    ['توليد رسائل الدعوة', '500 دينار'],
    ['معالجة دفعات الرسائل', '500 دينار'],
    ['مجموعة التحليلات المتقدمة', '600 دينار'],
    ['توسيع التخزين (10 جيجابايت)', '100 دينار']
]
add_table_rtl(headers, rows)

doc.add_paragraph()
doc.add_heading('4.3 رسوم الإعداد والتأهيل (مرة واحدة)', level=2)

headers = ['الخدمة', 'السعر', 'الوصف']
rows = [
    ['إعداد المنصة والتكوين', '1,000 دينار', 'إعداد الخادم والنطاق وSSL وقاعدة البيانات'],
    ['تكامل واتساب API', '500 دينار', 'إعداد واختبار Meta API'],
    ['جلسة التدريب الأولية', '500 دينار', 'تدريب عملي لمدة 4 ساعات'],
    ['إعداد هوية الشركة', '300 دينار', 'شعار وألوان وتخصيص'],
    ['مساعدة استيراد البيانات', '200 دينار', 'استيراد أولي لبيانات الأطباء/الفعاليات'],
    ['إجمالي تكلفة الإعداد', '2,500 دينار', 'رسوم مرة واحدة']
]
table = add_table_rtl(headers, rows)
# Highlight total row
for cell in table.rows[-1].cells:
    for paragraph in cell.paragraphs:
        for run in paragraph.runs:
            run.bold = True

doc.add_page_break()

# Section 5 - SLA
doc.add_heading('5. اتفاقية مستوى الخدمة (SLA)', level=1)

doc.add_heading('5.1 ضمان الاتاحة', level=2)
headers = ['المقياس', 'الالتزام']
rows = [
    ['اتاحة المنصة', '99.5% شهرياً'],
    ['الصيانة المجدولة', '4 ساعات كحد أقصى شهرياً (إعلان قبل 7 أيام)'],
    ['نجاح النسخ الاحتياطي', '99.9%']
]
add_table_rtl(headers, rows)

doc.add_paragraph()
doc.add_heading('5.2 أوقات استجابة الدعم', level=2)
headers = ['مستوى الأولوية', 'وقت الاستجابة', 'وقت الحل']
rows = [
    ['حرج (النظام متوقف)', 'ساعتان', '8 ساعات'],
    ['عالي (ميزة رئيسية معطلة)', '4 ساعات', '24 ساعة'],
    ['متوسط (مشكلة بسيطة)', '8 ساعات', '48 ساعة'],
    ['منخفض (طلب ميزة)', '24 ساعة', '7 أيام']
]
add_table_rtl(headers, rows)

doc.add_page_break()

# Section 6 - Timeline
doc.add_heading('6. الجدول الزمني للتنفيذ', level=1)

doc.add_heading('المرحلة الأولى: الإعداد والتكوين (الأسبوع 1-2)', level=2)
for item in ['توفير الخادم (1-2 يوم)', 'إعداد قاعدة البيانات (يوم واحد)', 'تثبيت شهادة SSL (يوم واحد)', 'نشر المنصة (1-2 يوم)']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('المرحلة الثانية: التخصيص والتدريب (الأسبوع 2-3)', level=2)
for item in ['هوية الشركة (يوم واحد)', 'إنشاء حسابات المستخدمين (يوم واحد)', 'جلسة التدريب الأولية (4 ساعات)', 'تسليم التوثيق (يوم واحد)']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('المرحلة الثالثة: الاختبار والانطلاق (الأسبوع 3-4)', level=2)
for item in ['اختبار النظام (يومان)', 'اختبار قبول المستخدم (2-3 أيام)', 'دعم الانطلاق (يوم الفعالية)', 'التسليم النهائي (يوم واحد)']:
    add_rtl_paragraph(f'• {item}')

doc.add_paragraph()
p = doc.add_paragraph()
run = p.add_run('إجمالي وقت التنفيذ: 3-4 أسابيع')
run.bold = True
run.font.size = Pt(14)

doc.add_page_break()

# Section 7 - Terms
doc.add_heading('7. الشروط والأحكام', level=1)

doc.add_heading('7.1 مدة العقد', level=2)
for item in ['الالتزام الأدنى: شهر واحد', 'العقد القياسي: 12 شهر (مع خصم 17%)', 'فترة الإشعار: 30 يوم إشعار خطي للإلغاء']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('7.2 شروط الدفع', level=2)
for item in ['دورة الفوترة: شهري مقدماً أو دفع سنوي', 'طرق الدفع: تحويل بنكي، نقد', 'التأخير: فترة سماح 7 أيام', 'تعليق الخدمة: بعد 15 يوم من عدم الدفع']:
    add_rtl_paragraph(f'• {item}')

doc.add_heading('7.3 البيانات والخصوصية', level=2)
for item in ['ملكية البيانات: العميل يحتفظ بالملكية الكاملة', 'الاحتفاظ بالبيانات: 30 يوم بعد إنهاء العقد', 'السرية: جميع بيانات العميل تعامل بسرية تامة']:
    add_rtl_paragraph(f'• {item}')

doc.add_page_break()

# Section 8 - Acceptance
doc.add_heading('8. القبول والتوقيع', level=1)

add_rtl_paragraph('صلاحية العرض: 60 يوم من تاريخ الإصدار (24 يونيو 2026)', bold=True)

doc.add_paragraph()
doc.add_heading('معلومات العميل', level=2)
for field in ['اسم الشركة:', 'الشخص المسؤول:', 'البريد الإلكتروني:', 'الهاتف:', 'العنوان:']:
    add_rtl_paragraph(f'{field} ________________________________')

doc.add_paragraph()
doc.add_heading('التوقيع والقبول', level=2)
add_rtl_paragraph('بالتوقيع أدناه، يوافق العميل على الشروط والأحكام المبينة في هذا العرض الفني والمالي.')

doc.add_paragraph()
for field in ['توقيع العميل:', 'الاسم:', 'المنصب:', 'التاريخ:']:
    add_rtl_paragraph(f'{field} ________________________________')

add_rtl_paragraph('ختم الشركة:')

doc.add_paragraph()
doc.add_heading('معلومات المزود', level=2)
for field in ['الشركة: منصة إدارة الفعاليات', 'العنوان: [عنوانك]', 'الهاتف: [هاتفك]', 'البريد الإلكتروني: [بريدك الإلكتروني]']:
    add_rtl_paragraph(field)

doc.add_paragraph()
doc.add_paragraph()
for field in ['توقيع المزود:', 'الاسم:', 'المنصب:', 'التاريخ:']:
    add_rtl_paragraph(f'{field} ________________________________')

add_rtl_paragraph('ختم الشركة:')

doc.add_page_break()

# Appendix
doc.add_heading('الملحق: معلومات الاتصال للدعم', level=1)

doc.add_heading('الدعم الفني', level=2)
add_rtl_paragraph('البريد الإلكتروني: support@[domain].com')
add_rtl_paragraph('الهاتف: [+218 XXX XXX XXX]')
add_rtl_paragraph('الساعات: الأحد-الخميس، 08:00-18:00 (توقيت ليبيا)')

doc.add_heading('إدارة الحساب', level=2)
add_rtl_paragraph('البريد الإلكتروني: accounts@[domain].com')
add_rtl_paragraph('الهاتف: [+218 XXX XXX XXX]')

doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p.add_run('شكراً لاهتمامك بمنصة إدارة الفعاليات')
run.bold = True
run.font.size = Pt(16)
run.font.color.rgb = RGBColor(44, 90, 160)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p.add_run('نتطلع للشراكة معك لتقديم تجارب إدارة فعاليات استثنائية')
run.font.size = Pt(14)

doc.add_paragraph()
doc.add_paragraph()
add_rtl_paragraph('أعد بواسطة: فريق منصة إدارة الفعاليات', alignment=WD_ALIGN_PARAGRAPH.CENTER)
add_rtl_paragraph('التاريخ: 24 يونيو 2026', alignment=WD_ALIGN_PARAGRAPH.CENTER)
add_rtl_paragraph('إصدار الوثيقة: 1.0', alignment=WD_ALIGN_PARAGRAPH.CENTER)

# Save
output_path = '/opt/event-organizer/OFFER_ARABIC.docx'
doc.save(output_path)
print(f'Document saved to: {output_path}')
