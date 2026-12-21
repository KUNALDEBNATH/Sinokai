from urllib.parse import urlsplit

from django import forms
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator


class ContactInquiryForm(forms.Form):
    firstName = forms.CharField(max_length=80)
    lastName = forms.CharField(max_length=80)
    email = forms.EmailField(max_length=254)
    phone = forms.CharField(max_length=40, required=False)
    company = forms.CharField(max_length=160)
    website = forms.CharField(max_length=255)
    problem = forms.CharField(max_length=2500)

    def clean_website(self):
        website = self.cleaned_data["website"]
        if not urlsplit(website).scheme:
            website = "https://" + website

        try:
            URLValidator(schemes=["http", "https"])(website)
        except ValidationError as error:
            raise ValidationError("Enter a valid website address.") from error
        return website
