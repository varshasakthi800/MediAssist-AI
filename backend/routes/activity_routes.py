
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database.database import get_db
from backend.database.crud import get_user_activity
from backend.services.auth_service import get_current_user


router = APIRouter(tags=["Activity"])


# GET: Retrieve the logged-in user's dashboard activity
@router.get("/activity")
def read_user_activity(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    activity = get_user_activity(
        db=db,
        user_id=current_user.id
    )

    return {
        "activity": activity
    }
