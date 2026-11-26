from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/")
def home():

    return {
        "message": "Employee Management System API is running"
    }
