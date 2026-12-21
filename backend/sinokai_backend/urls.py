from django.urls import path
from guide.contact_views import ContactInquiryView
from guide.views import ChatView, ResetView, HealthView

urlpatterns = [
    path("api/health/", HealthView.as_view()),
    path("api/contact-inquiries/", ContactInquiryView.as_view()),
    path("api/guide-chat/", ChatView.as_view()),
    path("api/guide-chat/reset/", ResetView.as_view()),
]
